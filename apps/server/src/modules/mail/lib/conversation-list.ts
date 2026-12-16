import { Array as Arr, Effect, Order } from "effect";
import type { FetchMessageObject, ImapFlow } from "imapflow";

import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

import { done, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import {
  hasFlag,
  isDraft,
  peopleOf,
  senderOf,
  validDate,
} from "#/modules/mail/lib/envelope.ts";
import { foldersOf, pathOf, wholePathOf } from "#/modules/mail/lib/folders.ts";
import { isText, partsOf } from "#/modules/mail/lib/parts.ts";
import { readSnippets } from "#/modules/mail/lib/snippet.ts";

const CONVERSATIONS_PER_PAGE = 40;
const MESSAGES_PER_SCAN = 120;

const bySequence = Order.mapInput(
  Order.Number,
  ({ seq }: FetchMessageObject) => seq
);

export const uidsOf = async (client: ImapFlow, ids: readonly string[]) =>
  done(
    await client.search(
      ids.length === 1
        ? { threadId: ids[0] }
        : { or: ids.map((threadId) => ({ threadId })) },
      { uid: true }
    )
  );

const candidates = async (
  client: ImapFlow,
  { before, search }: { readonly before?: number; readonly search?: string }
) => {
  // WARNING: Gmail announces new messages only in answer to a command: without this one, the newest are missing.
  await client.noop();

  const total = client.mailbox === false ? 0 : client.mailbox.exists;
  const newest = Math.min(before ?? total, total);

  if (search === undefined || search.trim() === "") {
    return Array.from({ length: newest }, (_, index) => newest - index);
  }

  const found = done(await client.search({ gmraw: search }));

  return Arr.reverse(found.filter((seq) => seq <= newest));
};

type Found = ReadonlyMap<string, Date | null>;

const scan = async (
  client: ImapFlow,
  seqs: readonly number[],
  found: Found = new Map()
): Promise<{ readonly found: Found; readonly next: number | null }> => {
  if (seqs.length === 0) {
    return { found, next: null };
  }

  const messages = await client.fetchAll(
    seqs.slice(0, MESSAGES_PER_SCAN).join(","),
    { internalDate: true, threadId: true }
  );

  const more = new Map(found);

  for (const { internalDate, seq, threadId = "" } of Arr.sort(
    messages,
    Order.flip(bySequence)
  )) {
    if (!more.has(threadId)) {
      if (more.size === CONVERSATIONS_PER_PAGE) {
        return { found: more, next: seq };
      }

      more.set(threadId, validDate(internalDate));
    }
  }

  return await scan(client, seqs.slice(MESSAGES_PER_SCAN), more);
};

const summaryOf = (
  id: string,
  date: Date | null,
  messages: Arr.NonEmptyReadonlyArray<FetchMessageObject>,
  snippetOf: (message: FetchMessageObject) => string
) => {
  const sent = messages.filter((message) => !isDraft(message));
  const newest = Arr.lastNonEmpty(messages);

  return ConversationSummary.make({
    count: sent.length,
    date,
    folders: foldersOf(messages.flatMap(({ labels = [] }) => [...labels])),
    hasAttachments: messages.some(({ bodyStructure }) =>
      partsOf(bodyStructure).some(
        (part) => !isText(part) && part.name !== null && part.id === null
      )
    ),
    hasDraft: sent.length < messages.length,
    id,
    senders: sent.flatMap((message) => senderOf(message) ?? []),
    snippet: snippetOf(newest),
    starred: messages.some((message) => hasFlag(message, "Flagged")),
    subject: messages[0].envelope?.subject ?? "",
    to: peopleOf(newest.envelope?.to),
    unread: messages.some((message) => !hasFlag(message, "Seen")),
  });
};

const describe = async (connection: Connection, found: Found) => {
  const uids = await uidsOf(connection.client, [...found.keys()]);

  const messages = await connection.client.fetchAll(
    uids.join(","),
    {
      bodyStructure: true,
      envelope: true,
      flags: true,
      internalDate: true,
      labels: true,
      threadId: true,
    },
    { uid: true }
  );

  const conversations = Arr.groupBy(
    Arr.sort(messages, bySequence),
    ({ threadId = "" }) => threadId
  );

  const snippetOf = await readSnippets(
    connection,
    Object.values(conversations).map((each) => Arr.lastNonEmpty(each))
  );

  return [...found].flatMap(([id, date]) => {
    const each = conversations[id] ?? [];

    return Arr.isReadonlyArrayNonEmpty(each)
      ? [summaryOf(id, date, each, snippetOf)]
      : [];
  });
};

/**
 * A page of the conversations of a folder, from the sequence number `before`: paging by it is safe, as a message that
 * goes only moves those above it down, so a page may repeat a conversation but never skips one. `browsing` finds them in the folder's own mailbox; `reading` then reads them
 * whole, also the messages the folder leaves out, such as the User's replies.
 */
export const listConversations = Effect.fn("listConversations")(
  function* listConversations(
    { browsing, reading }: { browsing: Connection; reading: Connection },
    {
      folder,
      ...page
    }: {
      readonly before?: number;
      readonly folder: string;
      readonly search?: string;
    }
  ) {
    const { found, next } = yield* withMailbox(
      browsing.client,
      yield* pathOf(browsing, folder),
      async () =>
        await scan(browsing.client, await candidates(browsing.client, page))
    );

    if (found.size === 0) {
      return ConversationList.make({ conversations: [], next });
    }

    const conversations = yield* withMailbox(
      reading.client,
      yield* wholePathOf(reading, folder),
      async () => await describe(reading, found)
    );

    return ConversationList.make({ conversations, next });
  }
);
