import type { ImapFlow } from "imapflow";

import { CATEGORIES, categoryOf } from "@courriel/contracts/mail/category";
import type { Category } from "@courriel/contracts/mail/category";

const found = async (client: ImapFlow, search: string) => {
  const answer = await client.search({ gmraw: search });

  return answer === false || answer === undefined ? null : answer;
};

const messagesOf = async (client: ImapFlow, category: Category) => {
  const search = `category:${category}`;
  const total = client.mailbox === false ? 0 : client.mailbox.exists;
  const seqs = (await found(client, search)) ?? [];

  if (seqs.length === 0 || seqs.length < total) {
    return seqs;
  }

  // WARNING: a server that ignores the operator finds every message, which would empty the inbox into the group.
  const others = await found(client, `-${search}`);

  return others?.length === 0 ? seqs : [];
};

/** The category of each message of the inbox that Gmail sorted in one of `categories`, by sequence number: none when it refuses the search. */
export const sortInbox = async (
  client: ImapFlow,
  categories: readonly Category[]
) => {
  const sorted = new Map<number, Category>();

  const answers = await Promise.all(
    categories.map(async (category) => ({
      category,
      seqs: await messagesOf(client, category),
    }))
  );

  for (const { category, seqs } of answers) {
    for (const seq of seqs) {
      if (!sorted.has(seq)) {
        sorted.set(seq, category);
      }
    }
  }

  return sorted;
};

/** The categories that decide what `folder` lists: only the inbox is sorted. */
export const categoriesFor = (
  folder: string,
  grouped: readonly Category[] = []
) => {
  const shown = categoryOf(folder);

  return shown === null && folder !== "inbox"
    ? []
    : CATEGORIES.filter(
        (category) => category === shown || grouped.includes(category)
      );
};

/** How many unread messages of the inbox are in none of `categories`; `null` when Gmail refuses the search. */
export const unreadOutside = async (
  client: ImapFlow,
  categories: readonly Category[]
) => {
  const seqs = await found(
    client,
    [
      "is:unread",
      ...categories.map((category) => `-category:${category}`),
    ].join(" ")
  );

  return seqs?.length ?? null;
};
