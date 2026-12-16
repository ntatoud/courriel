import { Effect, Predicate } from "effect";
import type { ImapFlow } from "imapflow";

import { LabelRefused } from "@courriel/contracts/mail/errors";

import { attempt, roleOf } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";

const GMAIL = /^(?:inbox$|\[(?:gmail|google mail)\])/iu;

const command = (run: () => Promise<{ readonly created?: boolean }>) =>
  attempt(async () => {
    try {
      const { created = true } = await run();

      return created;
    } catch (error) {
      if (Predicate.hasProperty(error, "responseStatus")) {
        return false;
      }

      throw error;
    }
  }).pipe(
    Effect.filterOrFail(
      (isDone) => isDone,
      () => LabelRefused.make({})
    )
  );

const ownLabel = Effect.fnUntraced(function* ownLabel(
  client: ImapFlow,
  name: string
) {
  const mailboxes = yield* attempt(async () => await client.list());
  const mailbox = mailboxes.find(({ path }) => path === name);

  // WARNING: Gmail lets a client delete some of its own folders: only a label of the User may go.
  return mailbox === undefined || GMAIL.test(name) || roleOf(mailbox) !== null
    ? yield* Effect.fail(LabelRefused.make({}))
    : name;
});

const freeName = (name: string) =>
  GMAIL.test(name) ? Effect.fail(LabelRefused.make({})) : Effect.succeed(name);

export const createLabel = Effect.fn("createLabel")(function* createLabel(
  { client }: Connection,
  { name }: { readonly name: string }
) {
  const path = yield* freeName(name);

  yield* command(async () => await client.mailboxCreate(path));
});

export const renameLabel = Effect.fn("renameLabel")(function* renameLabel(
  { client }: Connection,
  { name, to }: { readonly name: string; readonly to: string }
) {
  const path = yield* ownLabel(client, name);
  const next = yield* freeName(to);

  yield* command(async () => {
    await client.mailboxRename(path, next);

    return {};
  });
});

export const deleteLabel = Effect.fn("deleteLabel")(function* deleteLabel(
  { client }: Connection,
  { name }: { readonly name: string }
) {
  const path = yield* ownLabel(client, name);

  yield* command(async () => {
    await client.mailboxDelete(path);

    return {};
  });
});
