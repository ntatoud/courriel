import { Context, Effect, Layer, RcMap } from "effect";

import type { MailCredentials } from "@courriel/contracts/mail/credentials";
import { MailUnreachable } from "@courriel/contracts/mail/errors";

import { imapServer } from "#/env.ts";
import { readAttachment } from "#/modules/mail/lib/attachment.ts";
import { openAccount } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { changeConversations } from "#/modules/mail/lib/conversation-change.ts";
import { listConversations } from "#/modules/mail/lib/conversation-list.ts";
import { readConversation } from "#/modules/mail/lib/conversation-read.ts";
import { listFolders } from "#/modules/mail/lib/folders.ts";

type Lane = "browsing" | "reading";

type Use<Answer, Failure> = (
  connection: Connection
) => Effect.Effect<Answer, Failure>;

/**
 * Reads and files the mail of a Gmail account over IMAP. Browsing a folder and reading conversations go over a
 * connection each, so neither waits for the other.
 */
export class Gmail extends Context.Service<Gmail>()("@courriel/server/Gmail", {
  make: Effect.gen(function* make() {
    const server = yield* imapServer;

    const connections = yield* RcMap.make({
      idleTimeToLive: "5 minutes",
      lookup: ({ credentials }: { credentials: MailCredentials; lane: Lane }) =>
        openAccount(server, credentials),
    });

    const over =
      (lane: Lane) =>
      <Answer, Failure extends { readonly _tag: string }>(
        credentials: MailCredentials,
        use: Use<Answer, Failure>
      ) =>
        RcMap.get(connections, { credentials, lane }).pipe(
          Effect.flatMap(use),
          Effect.scoped,
          Effect.timeoutOrElse({
            duration: "20 seconds",
            orElse: () => Effect.fail(MailUnreachable.make({})),
          }),
          // WARNING: the map keeps a failed or dropped connection until it idles out: every later read would fail with it.
          Effect.tapError(({ _tag }) =>
            _tag === "MailUnreachable" || _tag === "MailCredentialsRefused"
              ? RcMap.invalidate(connections, { credentials, lane })
              : Effect.void
          )
        );

    const browse = over("browsing");
    const read = over("reading");

    return {
      attachment: (
        credentials: MailCredentials,
        wanted: Parameters<typeof readAttachment>[1]
      ) => read(credentials, (reading) => readAttachment(reading, wanted)),
      change: (
        credentials: MailCredentials,
        wanted: Parameters<typeof changeConversations>[1]
      ) => read(credentials, (reading) => changeConversations(reading, wanted)),
      check: (credentials: MailCredentials) =>
        read(credentials, () => Effect.void),
      conversation: (
        credentials: MailCredentials,
        wanted: Parameters<typeof readConversation>[1]
      ) => read(credentials, (reading) => readConversation(reading, wanted)),
      conversations: (
        credentials: MailCredentials,
        wanted: Parameters<typeof listConversations>[1]
      ) =>
        browse(credentials, (browsing) =>
          read(credentials, (reading) =>
            listConversations({ browsing, reading }, wanted)
          )
        ),
      folders: (credentials: MailCredentials) =>
        browse(credentials, listFolders),
    };
  }),
}) {
  static readonly layer = Layer.effect(Gmail, Gmail.make);
}
