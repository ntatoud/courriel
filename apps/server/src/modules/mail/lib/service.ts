import { Array as Arr, Context, Effect, Layer, Order, RcMap } from "effect";
import type { FetchMessageObject, ImapFlow } from "imapflow";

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
import { attempt, openMailbox } from "#/modules/mail/lib/connection.ts";
import { parseMessage, summaryOf } from "#/modules/mail/lib/parse-message.ts";

const newestFirst = Order.mapInput(
  Order.flip(Order.Number),
  ({ seq }: FetchMessageObject) => seq
);

/** Reads a Gmail account over IMAP, and never writes to it. */
export class Gmail extends Context.Service<Gmail>()("@courriel/server/Gmail", {
  make: Effect.gen(function* make() {
    const server = yield* imapServer;

    const mailboxes = yield* RcMap.make({
      idleTimeToLive: "1 minute",
      lookup: (credentials: MailCredentials) =>
        openMailbox(server, credentials),
    });

    const read = <Answer, Failure>(
      credentials: MailCredentials,
      use: (client: ImapFlow) => Effect.Effect<Answer, Failure>
    ) =>
      RcMap.get(mailboxes, credentials).pipe(
        Effect.flatMap(use),
        Effect.scoped,
        Effect.timeoutOrElse({
          duration: "20 seconds",
          orElse: () => Effect.fail(MailUnreachable.make({})),
        }),
        // WARNING: the map keeps a failed or dropped connection until it idles out: every later read would fail with it.
        Effect.tapError(() => RcMap.invalidate(mailboxes, credentials))
      );

    return {
      check: (credentials: MailCredentials) =>
        read(credentials, () => Effect.void),
      message: Effect.fn("Gmail.message")(function* message(
        credentials: MailCredentials,
        uid: number
      ) {
        const fetched = yield* read(credentials, (client) =>
          attempt(
            async () =>
              await client.fetchOne(
                String(uid),
                { envelope: true, internalDate: true, source: true },
                { uid: true }
              )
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
        return yield* read(credentials, (client) =>
          attempt(async () => {
            // WARNING: Gmail announces new messages only in answer to a command: without this one, the total is stale.
            await client.noop();

            const total = client.mailbox === false ? 0 : client.mailbox.exists;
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
          })
        );
      }),
    };
  }),
}) {
  static readonly layer = Layer.effect(Gmail, Gmail.make);
}
