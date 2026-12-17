import { Effect, Predicate } from "effect";
import { createTransport } from "nodemailer";
import type { SendMailOptions } from "nodemailer";

import type { MailCredentials } from "@courriel/contracts/mail/credentials";
import {
  MailCredentialsRefused,
  MailUnreachable,
  MessageRefused,
} from "@courriel/contracts/mail/errors";
import type { OutgoingMessage } from "@courriel/contracts/mail/outgoing-message";

import { compose } from "#/modules/mail/lib/compose.ts";
import { passwordOf } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { discardReplaced } from "#/modules/mail/lib/draft.ts";

const PERMANENT = 500;

const refusalOf = (cause: unknown) => {
  const isPermanent =
    Predicate.hasProperty(cause, "responseCode") &&
    Number(cause.responseCode) >= PERMANENT;

  if (Predicate.hasProperty(cause, "code") && cause.code === "EAUTH") {
    return isPermanent
      ? MailCredentialsRefused.make({})
      : MailUnreachable.make({});
  }

  const isRefused =
    isPermanent ||
    (Predicate.hasProperty(cause, "code") && cause.code === "EENVELOPE");

  return isRefused ? MessageRefused.make({}) : MailUnreachable.make({});
};

interface Account {
  readonly credentials: MailCredentials;
  readonly server: {
    readonly host: string;
    readonly port: number;
    readonly secure: boolean;
  };
}

const deliver = (options: SendMailOptions, { credentials, server }: Account) =>
  Effect.acquireUseRelease(
    Effect.sync(() =>
      createTransport({
        ...server,
        auth: { pass: passwordOf(credentials), user: credentials.email },
      })
    ),
    (transport) =>
      Effect.tryPromise(async () => await transport.sendMail(options)).pipe(
        Effect.catch(({ cause }) =>
          Effect.logWarning("SMTP failed", cause).pipe(
            Effect.andThen(Effect.fail(refusalOf(cause)))
          )
        )
      ),
    (transport) =>
      Effect.sync(() => {
        transport.close();
      })
  );

/** Sends a message. Gmail files it among the sent ones by itself: a copy over IMAP would be a second one. */
export const sendMessage = Effect.fn("sendMessage")(function* sendMessage(
  connection: Connection,
  {
    credentials,
    message,
    server,
  }: Account & { readonly message: typeof OutgoingMessage.Type }
) {
  const options = yield* compose(connection, {
    from: credentials.email,
    message,
  });

  yield* deliver(options, { credentials, server });
  yield* discardReplaced(connection, message);
});
