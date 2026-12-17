import { Array as Arr, Order } from "effect";
import type { ImapFlow } from "imapflow";

import type { Category } from "@courriel/contracts/mail/category";

import { done } from "#/modules/mail/lib/connection.ts";
import { bySequence } from "#/modules/mail/lib/scan.ts";
import type { Survey } from "#/modules/mail/lib/scan.ts";

interface Placed {
  readonly place: Category | null;
  readonly unread: number;
}

const unreadOf = async (client: ImapFlow, { listed }: Survey) =>
  done(await client.search({ seen: false })).filter((seq) => listed.has(seq));

const placeFrom = async (
  client: ImapFlow,
  { listed, placeOf }: Survey,
  { oldest, unread }: { oldest: number; unread: readonly number[] }
) => {
  const isUnread = new Set(unread);
  const placed = new Map<string, Placed>();

  const messages = await client.fetchAll(`${oldest}:*`, { threadId: true });

  for (const { seq, threadId = "" } of Arr.sort(
    messages.filter((message) => listed.has(message.seq)),
    Order.flip(bySequence)
  )) {
    const known = placed.get(threadId) ?? { place: placeOf(seq), unread: 0 };

    placed.set(threadId, {
      ...known,
      unread: known.unread + (isUnread.has(seq) ? 1 : 0),
    });
  }

  return placed;
};

/** Every conversation `surveyed` lists, the newest first, with the place it is in. */
export const placeAll = async (client: ImapFlow, surveyed: Survey) =>
  surveyed.listed.size === 0
    ? new Map<string, Placed>()
    : await placeFrom(client, surveyed, {
        oldest: 1,
        unread: await unreadOf(client, surveyed),
      });

/**
 * How many unread messages each place holds. The messages from the oldest unread one are enough: the newest of a
 * conversation, which says where it is, comes after its unread ones.
 */
export const countUnread = async (client: ImapFlow, surveyed: Survey) => {
  const unread = await unreadOf(client, surveyed);

  if (!surveyed.isSorted || !Arr.isArrayNonEmpty(unread)) {
    return (place: Category | null) => (place === null ? unread.length : 0);
  }

  const placed = await placeFrom(client, surveyed, {
    oldest: Arr.min(unread, Order.Number),
    unread,
  });

  return (place: Category | null) =>
    [...placed.values()]
      .filter((each) => each.place === place)
      .reduce((sum, each) => sum + each.unread, 0);
};
