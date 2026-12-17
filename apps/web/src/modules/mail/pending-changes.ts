import type { QueryClient } from "@tanstack/react-query";
import { Struct } from "effect";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { Folder } from "@courriel/contracts/mail/folder";

import type { Change } from "#/modules/mail/mail-act.ts";
import { changeList, markMessages } from "#/modules/mail/mail-change.ts";

const KEPT_AFTER_MS = 20_000;

interface Pending {
  readonly account: string;
  readonly change: Change;
  readonly doneAt: number | null;
  readonly known: readonly ConversationSummary[];
}

const byClient = new WeakMap<QueryClient, Set<Pending>>();

const heldBy = (queryClient: QueryClient) => {
  const held = byClient.get(queryClient) ?? new Set<Pending>();
  byClient.set(queryClient, held);

  return held;
};

const pendingOf = (queryClient: QueryClient, account: string) => {
  const held = heldBy(queryClient);
  const now = Date.now();

  for (const each of held) {
    if (each.doneAt !== null && now - each.doneAt > KEPT_AFTER_MS) {
      held.delete(each);
    }
  }

  return [...held].filter((each) => each.account === account);
};

/**
 * Keeps `change` drawn in what Gmail answers until it has made it, and a while after, as a listing of Gmail may lag
 * behind its changes: no answer read meanwhile brings back what the User changed. `settle` lets it go at once when
 * Gmail refused it. `known` are the conversations as they were before it.
 */
export const holdChange = (
  queryClient: QueryClient,
  account: string,
  change: Change,
  known: readonly ConversationSummary[]
) => {
  const held = heldBy(queryClient);
  const ids = new Set(change.ids);

  let pending: Pending = {
    account,
    change,
    doneAt: null,
    known: known.filter(({ id }) => ids.has(id)),
  };

  held.add(pending);

  return {
    settle: (isDone: boolean) => {
      held.delete(pending);

      if (isDone) {
        pending = { ...pending, doneAt: Date.now() };
        held.add(pending);
      }
    },
  };
};

export const isChanging = (queryClient: QueryClient, account: string) =>
  pendingOf(queryClient, account).some(({ doneAt }) => doneAt === null);

export const listWithPending = (
  queryClient: QueryClient,
  {
    account,
    folder,
    isFirst,
  }: {
    readonly account: string;
    readonly folder: string;
    readonly isFirst: boolean;
  },
  answered: ConversationList
) => {
  let list = answered;

  for (const { change, known } of pendingOf(queryClient, account)) {
    list = changeList(list, { change, folder, isFirst, known });
  }

  return list;
};

export const conversationWithPending = (
  queryClient: QueryClient,
  account: string,
  answered: Conversation
) => {
  let conversation = answered;

  for (const { change } of pendingOf(queryClient, account)) {
    if (change.ids.includes(conversation.id)) {
      conversation = markMessages(conversation, change.action, conversation);
    }
  }

  return conversation;
};

/** The folders Gmail answered, with the unread counts `shown` while a change is on its way: Gmail counts it only once made. */
export const foldersWithPending = (
  queryClient: QueryClient,
  account: string,
  {
    answered,
    shown,
  }: { readonly answered: readonly Folder[]; readonly shown: readonly Folder[] }
) => {
  if (!isChanging(queryClient, account)) {
    return answered;
  }

  const unreadOf = new Map(shown.map(({ id, unread }) => [id, unread]));

  return answered.map((folder) => {
    const unread = unreadOf.get(folder.id);

    return unread === undefined || unread === folder.unread
      ? folder
      : Folder.make(Struct.assign(folder, { unread }));
  });
};
