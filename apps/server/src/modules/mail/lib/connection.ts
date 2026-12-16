import { Effect, Predicate, Redacted } from "effect";
import { constVoid } from "effect/Function";
import { ImapFlow } from "imapflow";

import type { MailCredentials } from "@courriel/contracts/mail/credentials";
import {
  MailCredentialsRefused,
  MailUnreachable,
} from "@courriel/contracts/mail/errors";

const withoutSpaces = (appPassword: string) =>
  appPassword.replaceAll(/\s/gu, "");

const failed = (cause: unknown) =>
  Effect.logWarning("IMAP failed", cause).pipe(
    Effect.andThen(Effect.fail(MailUnreachable.make({})))
  );

/** Runs a command of the IMAP client; whatever makes it fail, Gmail is out of reach. */
export const attempt = <Answer>(command: () => Promise<Answer>) =>
  Effect.tryPromise(command).pipe(Effect.catch(({ cause }) => failed(cause)));

const logIn = (client: ImapFlow) =>
  Effect.tryPromise(async () => {
    await client.connect();
  }).pipe(
    Effect.catch(
      Effect.fnUntraced(function* refuse({ cause }) {
        if (Predicate.hasProperty(cause, "authenticationFailed")) {
          return yield* Effect.fail(MailCredentialsRefused.make({}));
        }

        return yield* failed(cause);
      })
    )
  );

/**
 * A connection to the mailbox that holds every message, closed with its scope. Gmail names that mailbox in the
 * account's language, so its `\All` role finds it; an account that hides it from IMAP falls back to its inbox.
 */
export const openMailbox = Effect.fn("openMailbox")(function* openMailbox(
  server: { host: string; port: number; secure: boolean },
  { appPassword, email }: MailCredentials
) {
  const client = yield* Effect.acquireRelease(
    Effect.sync(
      () =>
        new ImapFlow({
          ...server,
          auth: {
            pass: withoutSpaces(Redacted.value(appPassword)),
            user: email,
          },
          disableAutoIdle: true,
          logger: false,
        })
    ),
    (opened) =>
      Effect.sync(() => {
        opened.close();
      })
  );

  // WARNING: without a listener, a connection Gmail drops throws out of the process.
  client.on("error", constVoid);

  yield* logIn(client);

  const mailboxes = yield* attempt(async () => await client.list());

  const all = mailboxes.find(
    ({ specialUse }) => specialUse === String.raw`\All`
  );

  yield* attempt(
    async () =>
      await client.mailboxOpen(all?.path ?? "INBOX", { readOnly: true })
  );

  return client;
});
