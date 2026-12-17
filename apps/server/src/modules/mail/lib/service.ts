import { Array as Arr, Context, Effect, Layer, Order, RcMap } from "effect";
import type { FetchMessageObject } from "imapflow";

import type { MailCredentials } from "@courriel/contracts/mail/credentials";
import {
  MailUnreachable,
  MessageNotFound,
} from "@courriel/contracts/mail/errors";
import {
  MESSAGES_PER_PAGE,
  MessagePage,
} from "@courriel/contracts/mail/message-page";

import { imapServer } from "#/env.ts";
import { readAttachment } from "#/modules/mail/lib/attachment.ts";
import { openAccount, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { changeConversations } from "#/modules/mail/lib/conversation-change.ts";
import { listConversations } from "#/modules/mail/lib/conversation-list.ts";
import { readConversation } from "#/modules/mail/lib/conversation-read.ts";
import { listFolders, wholePathOf } from "#/modules/mail/lib/folders.ts";
import { parseMessage, summaryOf } from "#/modules/mail/lib/parse-message.ts";

const newestFirst = Order.mapInput(
  Order.flip(Order.Number),
  ({ seq }: FetchMessageObject) => seq
);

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
      message: Effect.fn("Gmail.message")(function* message(
        credentials: MailCredentials,
        uid: number
      ) {
        const fetched = yield* read(
          credentials,
          Effect.fnUntraced(function* fetch(connection) {
            return yield* withMailbox(
              connection.client,
              yield* wholePathOf(connection, "all"),
              async () =>
                await connection.client.fetchOne(
                  String(uid),
                  { envelope: true, internalDate: true, source: true },
                  { uid: true }
                )
            );
          })
        ).pipe(
          Effect.catchTag("FolderNotFound", () =>
            Effect.succeed(false as const)
          )
        );

        if (fetched === false || fetched.source === undefined) {
          return yield* Effect.fail(MessageNotFound.make({}));
        }

        const { source } = fetched;

        return yield* Effect.promise(
          async () => await parseMessage(fetched, source)
        );
      }),
      messages: Effect.fn("Gmail.messages")(function* messages(
        credentials: MailCredentials,
        page: number
      ) {
        return yield* read(
          credentials,
          Effect.fnUntraced(function* list(connection) {
            const { client } = connection;

            return yield* withMailbox(
              client,
              yield* wholePathOf(connection, "all"),
              async () => {
                // WARNING: Gmail announces new messages only in answer to a command: without this one, the total is stale.
                await client.noop();

                const total =
                  client.mailbox === false ? 0 : client.mailbox.exists;

                const newest = total - (page - 1) * MESSAGES_PER_PAGE;

                if (newest < 1) {
                  return MessagePage.make({ messages: [], total });
                }

                const oldest = Math.max(1, newest - MESSAGES_PER_PAGE + 1);

                const fetched = await client.fetchAll(`${oldest}:${newest}`, {
                  envelope: true,
                  flags: true,
                  internalDate: true,
                });

                return MessagePage.make({
                  messages: Arr.sort(fetched, newestFirst).map((each) =>
                    summaryOf(each)
                  ),
                  total,
                });
              }
            );
          })
        ).pipe(
          Effect.catchTag("FolderNotFound", () =>
            Effect.succeed(MessagePage.make({ messages: [], total: 0 }))
          )
        );
      }),
    };
  }),
}) {
  static readonly layer = Layer.effect(Gmail, Gmail.make);
}
