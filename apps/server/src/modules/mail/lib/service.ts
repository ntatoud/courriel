import { Context, Effect, Layer, RcMap } from "effect";

import type { MailCredentials } from "@courriel/contracts/mail/credentials";
import { MailUnreachable } from "@courriel/contracts/mail/errors";

import { dnsServer, imapServer, smtpServer } from "#/env.ts";
import { openAccount } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";

type Lane =
  | "browsing"
  | "files"
  | "opening"
  | "reading"
  | "subscriptions"
  | "writing";

const PATIENCE = {
  browsing: "20 seconds",
  files: "3 minutes",
  opening: "20 seconds",
  reading: "20 seconds",
  subscriptions: "4 minutes",
  writing: "3 minutes",
} as const;

const DROPPED = new Set([
  "MailCredentialsRefused",
  "MailNotMoved",
  "MailUnreachable",
]);

/**
 * Reads and files the mail of a Gmail account over IMAP. Browsing a folder, opening a conversation, reading and filing
 * conversations, downloading files, writing and looking for subscriptions go over a connection each, so none waits for
 * the files of another: a conversation the User opens never waits behind a list read again or a change. `smtp` is
 * where, and through whose DNS, the mail is sent.
 */
export class Gmail extends Context.Service<Gmail>()("@courriel/server/Gmail", {
  make: Effect.gen(function* make() {
    const server = yield* imapServer;
    const smtp = { dns: yield* dnsServer, server: yield* smtpServer };

    const connections = yield* RcMap.make({
      idleTimeToLive: "5 minutes",
      lookup: ({ credentials }: { credentials: MailCredentials; lane: Lane }) =>
        openAccount(server, credentials),
    });

    const over =
      (lane: Lane) =>
      <Answer, Failure extends { readonly _tag: string }>(
        credentials: MailCredentials,
        use: (connection: Connection) => Effect.Effect<Answer, Failure>
      ) =>
        RcMap.get(connections, { credentials, lane }).pipe(
          Effect.flatMap(use),
          Effect.scoped,
          Effect.timeoutOrElse({
            duration: PATIENCE[lane],
            orElse: () => Effect.fail(MailUnreachable.make({})),
          }),
          // WARNING: the map keeps a failed or dropped connection until it idles out: every later read would fail with it.
          Effect.tapError(({ _tag }) =>
            DROPPED.has(_tag)
              ? RcMap.invalidate(connections, { credentials, lane })
              : Effect.void
          )
        );

    return {
      browse: over("browsing"),
      download: over("files"),
      open: over("opening"),
      read: over("reading"),
      smtp,
      sortLists: over("subscriptions"),
      write: over("writing"),
    };
  }),
}) {
  static readonly layer = Layer.effect(Gmail, Gmail.make);
}
