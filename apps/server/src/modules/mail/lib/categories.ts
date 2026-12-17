import type { ImapFlow, SearchObject } from "imapflow";

import { CATEGORIES, categoryOf } from "@courriel/contracts/mail/category";
import type { Category } from "@courriel/contracts/mail/category";

import { done } from "#/modules/mail/lib/connection.ts";

const BY_UID = { uid: true } as const;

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

/** The uids of the messages of the Primary tab among those `search` finds: all of them when Gmail refuses to search a category. */
export const inPrimary = async (client: ImapFlow, search: SearchObject) => {
  const primary = await client.search(
    { ...search, gmraw: "category:primary" },
    BY_UID
  );

  return done(
    primary === false ? await client.search(search, BY_UID) : primary
  );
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
