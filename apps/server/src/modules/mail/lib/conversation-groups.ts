import { Array as Arr } from "effect";
import type { ImapFlow } from "imapflow";

import type { Category } from "@courriel/contracts/mail/category";
import { ConversationGroup } from "@courriel/contracts/mail/conversation-group";

import { categoriesFor } from "#/modules/mail/lib/categories.ts";
import { done } from "#/modules/mail/lib/connection.ts";
import { senderOf } from "#/modules/mail/lib/envelope.ts";
import { bySequence, messagesIn, scan } from "#/modules/mail/lib/scan.ts";
import type { Survey, Wanted } from "#/modules/mail/lib/scan.ts";

const NEWEST_SHOWN = 5;
const MESSAGES_PER_GROUP_SCAN = 20;

const newestIn = async (
  client: ImapFlow,
  surveyed: Survey,
  category: Category
) => {
  const { found } = await scan(client, surveyed, {
    atOnce: MESSAGES_PER_GROUP_SCAN,
    most: NEWEST_SHOWN,
    seqs: messagesIn(surveyed, category),
  });

  return { category, newest: [...found.values()] };
};

export const readGroups = async (
  client: ImapFlow,
  surveyed: Survey,
  { folder, grouped }: Wanted
) => {
  if (!surveyed.isSorted) {
    return [];
  }

  const groups = await Promise.all(
    categoriesFor(folder, grouped).map(
      async (category) => await newestIn(client, surveyed, category)
    )
  );

  const filled = groups.filter(({ newest }) => newest.length > 0);

  if (filled.length === 0) {
    return [];
  }

  const [messages, unread] = await Promise.all([
    client.fetchAll(
      filled.flatMap(({ newest }) => newest.map(({ seq }) => seq)).join(","),
      { envelope: true }
    ),
    client.search({ seen: false }),
  ]);

  const listed = done(unread).filter((seq) => surveyed.listed.has(seq));

  return filled.map(({ category, newest }) => {
    const shown = new Set(newest.map(({ seq }) => seq));

    return ConversationGroup.make({
      category,
      date: newest[0]?.date ?? null,
      senders: Arr.reverse(Arr.sort(messages, bySequence)).flatMap((message) =>
        shown.has(message.seq) ? (senderOf(message) ?? []) : []
      ),
      unread: listed.filter((seq) => surveyed.placeOf(seq) === category).length,
    });
  });
};
