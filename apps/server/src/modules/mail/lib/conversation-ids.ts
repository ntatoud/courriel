import { Array as Arr, Effect } from "effect";
import type { ImapFlow } from "imapflow";

import { MAX_CONVERSATIONS } from "@courriel/contracts/mail/conversation-change";

import { done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import { pathOf, wholePathOf } from "#/modules/mail/lib/folders.ts";
import { placedHere } from "#/modules/mail/lib/placement.ts";
import { ofThreads, survey } from "#/modules/mail/lib/scan.ts";
import type { Wanted } from "#/modules/mail/lib/scan.ts";

const unreadIn = async (client: ImapFlow, ids: readonly string[]) => {
  const seqs = done(await client.search({ ...ofThreads(ids), seen: false }));

  return seqs.length === 0
    ? []
    : await client.fetchAll(seqs.join(","), { threadId: true });
};

/** The unread messages are those of the whole conversation: one archived keeps it unread. */
export const listConversationIds = Effect.fn("listConversationIds")(
  function* listConversationIds(
    connection: Connection,
    { withoutUnread, ...wanted }: Wanted & { readonly withoutUnread?: "true" }
  ) {
    const { client } = connection;

    const held = yield* withMailbox(
      client,
      yield* pathOf(connection, wanted.folder),
      async () => await placedHere(client, await survey(client, wanted))
    );

    if (withoutUnread !== undefined) {
      return held.map(({ id, messages }) => ({ id, messages, unread: [] }));
    }

    const unread = yield* withMailbox(
      client,
      yield* wholePathOf(connection, wanted.folder),
      async () => {
        await client.noop();

        return await Promise.all(
          Arr.chunksOf(
            held.map(({ id }) => id),
            MAX_CONVERSATIONS
          ).map(async (ids) => await unreadIn(client, ids))
        );
      }
    );

    const unreadOf = Arr.groupBy(
      unread.flat(),
      ({ threadId = "" }) => threadId
    );

    return held.map(({ id, messages }) => ({
      id,
      messages,
      unread: (unreadOf[id] ?? []).flatMap(({ emailId = [] }) => emailId),
    }));
  }
);
