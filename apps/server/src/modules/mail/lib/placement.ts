import { Array as Arr, Order } from "effect";
import type { FetchMessageObject, ImapFlow } from "imapflow";

import type { Category } from "@courriel/contracts/mail/category";

import { done } from "#/modules/mail/lib/connection.ts";
import { bySequence, ofThreads } from "#/modules/mail/lib/scan.ts";
import type { Survey } from "#/modules/mail/lib/scan.ts";

const FEW_MESSAGES = 2000;
const FEW_THREADS = 500;

const threadsOf = async (client: ImapFlow, range: string) =>
  Arr.sort(
    await client.fetchAll(range, { threadId: true }),
    Order.flip(bySequence)
  );

const unseen = async (client: ImapFlow) =>
  done(await client.search({ seen: false }));

const placesOf = (
  { listed, placeOf }: Survey,
  newestFirst: readonly FetchMessageObject[]
) => {
  const places = new Map<string, Category | null>();

  for (const { seq, threadId = "" } of newestFirst) {
    if (listed.has(seq) && !places.has(threadId)) {
      places.set(threadId, placeOf(seq));
    }
  }

  return places;
};

/** The conversations `surveyed` lists in its folder, the newest first, with the messages of each in the mailbox. */
export const placedHere = async (client: ImapFlow, surveyed: Survey) => {
  if (surveyed.listed.size === 0) {
    return [];
  }

  const [messages, unread] = await Promise.all([
    threadsOf(client, "1:*"),
    unseen(client),
  ]);

  const isUnread = new Set(unread);
  const conversations = Arr.groupBy(messages, ({ threadId = "" }) => threadId);

  return [...placesOf(surveyed, messages)].flatMap(([id, place]) => {
    const each = conversations[id] ?? [];

    return place === surveyed.shown
      ? [
          {
            id,
            messages: each.flatMap(({ emailId = [] }) => emailId),
            unread: each.flatMap(({ emailId = [], seq }) =>
              isUnread.has(seq) ? emailId : []
            ),
          },
        ]
      : [];
  });
};

const threadsOfUnread = async (
  client: ImapFlow,
  unread: Arr.NonEmptyReadonlyArray<number>
) => {
  const oldest = Arr.min(unread, Order.Number);

  const total = client.mailbox === false ? 0 : client.mailbox.exists;

  if (total - oldest < FEW_MESSAGES || unread.length > FEW_THREADS) {
    return `${oldest}:*`;
  }

  const messages = await threadsOf(client, unread.join(","));
  const ids = new Set(messages.map(({ threadId = "" }) => threadId));

  return done(await client.search(ofThreads([...ids]))).join(",");
};

/** How many unread messages each place holds: each counts where the newest message of its conversation is. */
export const countUnread = async (client: ImapFlow, surveyed: Survey) => {
  const found = await unseen(client);
  const unread = found.filter((seq) => surveyed.listed.has(seq));

  if (!surveyed.isSorted || !Arr.isArrayNonEmpty(unread)) {
    return (place: Category | null) => (place === null ? unread.length : 0);
  }

  const isUnread = new Set(unread);

  const messages = await threadsOf(
    client,
    await threadsOfUnread(client, unread)
  );

  const places = placesOf(surveyed, messages);

  return (place: Category | null) =>
    messages.filter(
      ({ seq, threadId = "" }) =>
        isUnread.has(seq) && places.get(threadId) === place
    ).length;
};
