import { Effect } from "effect";
import { createTransport } from "nodemailer";

import { compose } from "#/modules/mail/lib/compose.ts";
import { attempt, done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { pathOf } from "#/modules/mail/lib/folders.ts";

const BY_UID = { uid: true } as const;

const DRAFT = [String.raw`\Draft`, String.raw`\Seen`];

const onMessage = Effect.fnUntraced(function* onMessage(
  connection: Connection,
  {
    folder,
    messageId,
  }: { readonly folder: string; readonly messageId: string },
  use: (range: string) => Promise<void>
) {
  const { client } = connection;

  yield* withMailbox(client, yield* pathOf(connection, folder), async () => {
    await client.noop();

    const uids = done(
      await client.search({ header: { "message-id": messageId } }, BY_UID)
    );

    if (uids.length > 0) {
      await use(uids.join(","));
    }
  });
});

/** WARNING: Gmail keeps a message deleted anywhere but in Trash among all the mail, so a draft goes through it. */
export const discardDraft = Effect.fn("discardDraft")(
  function* discardDraft(connection: Connection, messageId: string) {
    const { client } = connection;
    const trash = yield* pathOf(connection, "trash");

    yield* onMessage(
      connection,
      { folder: "drafts", messageId },
      async (range) => {
        done(await client.messageMove(range, trash, BY_UID));
      }
    );
    yield* onMessage(
      connection,
      { folder: "trash", messageId },
      async (range) => {
        done(await client.messageDelete(range, BY_UID));
      }
    );
  },
  Effect.catchTag("FolderNotFound", () => Effect.void)
);

/** Removes the draft a message takes the place of. The message is safe by then: a failure only leaves the old draft. */
export const discardReplaced = (
  connection: Connection,
  { replaces }: { readonly replaces: string | null }
) =>
  replaces === null
    ? Effect.void
    : Effect.ignore(discardDraft(connection, replaces));

export const saveDraft = Effect.fn("saveDraft")(function* saveDraft(
  connection: Connection,
  { from, message }: Parameters<typeof compose>[1]
) {
  const { client } = connection;
  const path = yield* pathOf(connection, "drafts");
  const options = yield* compose(connection, { from, message });

  const messageId = yield* attempt(async () => {
    const { message: raw, messageId: id } = await createTransport({
      buffer: true,
      streamTransport: true,
    }).sendMail(options);

    if (!Buffer.isBuffer(raw)) {
      throw new TypeError("The draft is not whole");
    }

    done(await client.append(path, raw, DRAFT));

    return id;
  });

  yield* discardReplaced(connection, message);

  return { messageId };
});
