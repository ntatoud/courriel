import type { QueryClient } from "@tanstack/react-query";
import { Array as Arr, Match, Order, Struct } from "effect";

import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import {
  Folder,
  folderOrder,
  labelFolder,
  labelOf,
} from "@courriel/contracts/mail/folder";

import { api } from "#/lib/api.ts";
import { emptyLabel, expectLabels } from "#/modules/mail/expected-labels.ts";
import { withoutHidden } from "#/modules/mail/hidden-drafts.ts";
import type { Pages } from "#/modules/mail/hidden-drafts.ts";
import { folderAfter } from "#/modules/mail/label-folder.ts";
import { lastSentOf } from "#/modules/mail/last-sent.ts";
import { isApart } from "#/modules/mail/mail-act.ts";
import type { Change } from "#/modules/mail/mail-act.ts";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";
import { redrawMail } from "#/modules/mail/redraw-mail.ts";

type Action = Change["action"];

export const leaves = (folder: string, action: Action) =>
  Match.valueTags(action, {
    Delete: () => true,
    File: ({ remove }) => remove.includes(folder),
    MarkRead: () => false,
    Restore: () => isApart(folder),
    Spam: () => folder !== "spam",
    Star: ({ starred }) => folder === "starred" && !starred,
    Trash: () => folder !== "trash",
  });

const enters = (folder: string, action: Action) =>
  Match.valueTags(action, {
    Delete: () => false,
    File: ({ add }) => add.includes(folder),
    MarkRead: () => false,
    Restore: ({ folders }) => folder === "all" || folders.includes(folder),
    Spam: () => folder === "spam",
    Star: ({ starred }) => folder === "starred" && starred,
    Trash: () => folder === "trash",
  });

const refiled = (folders: readonly string[], action: Action) =>
  Match.valueTags(action, {
    Delete: () => [],
    File: ({ add, remove }) => {
      const kept = new Set([...folders, ...add]);

      for (const id of remove) {
        kept.delete(id);
      }

      return [...kept];
    },
    MarkRead: () => folders,
    Restore: ({ folders: home }) => home,
    Spam: () => [],
    Star: () => folders,
    Trash: () => [],
  });

const changed = (conversation: ConversationSummary, action: Action) =>
  ConversationSummary.make(
    Struct.assign(conversation, {
      folders: refiled(conversation.folders, action),
      starred: action._tag === "Star" ? action.starred : conversation.starred,
      unread: action._tag === "MarkRead" ? !action.read : conversation.unread,
    })
  );

const timeOf = ({ date }: ConversationSummary) => date?.getTime() ?? 0;

const withArrivals = (
  list: ConversationList,
  arrivals: readonly ConversationSummary[]
) => {
  const oldest = list.conversations.at(-1);

  const fitting = arrivals.filter(
    (arrival) =>
      list.next === null ||
      (oldest !== undefined && timeOf(arrival) >= timeOf(oldest))
  );

  return Arr.sortWith(
    [...list.conversations, ...fitting],
    timeOf,
    Order.flip(Order.Number)
  );
};

const changePages = (
  pages: Pages,
  folder: string,
  { action, ids }: Change,
  known: readonly ConversationSummary[]
) => {
  const asked = new Set(ids);

  const here = new Set(
    pages.pages.flatMap(({ conversations }) =>
      conversations.map(({ id }) => id)
    )
  );

  const arrivals = enters(folder, action)
    ? known.flatMap((conversation) =>
        here.has(conversation.id) ? [] : [changed(conversation, action)]
      )
    : [];

  return {
    ...pages,
    pages: pages.pages.map((list, index) => {
      const conversations = list.conversations.flatMap((conversation) => {
        if (!asked.has(conversation.id)) {
          return [conversation];
        }

        return leaves(folder, action) ? [] : [changed(conversation, action)];
      });

      const next = ConversationList.make(
        Struct.assign(list, { conversations })
      );

      return index === 0 && arrivals.length > 0
        ? ConversationList.make(
            Struct.assign(next, { conversations: withArrivals(next, arrivals) })
          )
        : next;
    }),
  } satisfies Pages;
};

const unreadAfter = (
  { id, unread }: Folder,
  action: Action,
  known: readonly ConversationSummary[]
) => {
  const gained = known.filter((conversation) =>
    action._tag === "MarkRead"
      ? !action.read &&
        !conversation.unread &&
        conversation.folders.includes(id)
      : conversation.unread && enters(id, action)
  ).length;

  const lost = known.filter(
    (conversation) =>
      conversation.unread &&
      conversation.folders.includes(id) &&
      (action._tag === "MarkRead" ? action.read : leaves(id, action))
  ).length;

  return Math.max(0, unread + gained - lost);
};

const markMessages = (
  conversation: Conversation,
  action: Action,
  shown: Conversation
) => {
  const newest = lastSentOf(shown) ?? shown.messages.at(-1);

  return Conversation.make(
    Struct.assign(conversation, {
      folders: refiled(conversation.folders, action),
      messages: conversation.messages.map((message) => {
        if (action._tag === "MarkRead") {
          return ConversationMessage.make(
            Struct.assign(message, {
              unread: !action.read && message === newest,
            })
          );
        }

        return action._tag === "Star"
          ? ConversationMessage.make(
              Struct.assign(message, {
                starred: action.starred && message === newest,
              })
            )
          : message;
      }),
    })
  );
};

export const knownConversations = (
  queryClient: QueryClient,
  account: string,
  ids: readonly string[]
) => {
  const asked = new Set(ids);
  const found = new Map<string, ConversationSummary>();

  for (const [, pages] of queryClient.getQueriesData<Pages>({
    queryKey: api.mail.conversations.key({
      input: { query: { account } },
      type: "query",
    }),
  })) {
    for (const { conversations } of pages?.pages ?? []) {
      for (const conversation of conversations) {
        if (asked.has(conversation.id)) {
          found.set(conversation.id, conversation);
        }
      }
    }
  }

  return [...found.values()];
};

/**
 * Shows `change` as done in every list, count and conversation of `account` on this device, before Gmail answers. `known` are the
 * conversations as they were: one that comes back to a list is drawn from there.
 */
export const showChange = (
  queryClient: QueryClient,
  account: string,
  change: Change,
  known: readonly ConversationSummary[]
) => {
  const ids = new Set(change.ids);

  redrawMail(queryClient, account, {
    conversation: (conversation) =>
      ids.has(conversation.id)
        ? markMessages(
            conversation,
            change.action,
            withoutHidden(queryClient, conversation)
          )
        : conversation,
    folder: (folder) =>
      Folder.make(
        Struct.assign(folder, {
          unread: unreadAfter(folder, change.action, known),
        })
      ),
    pages: (pages, folder) => changePages(pages, folder, change, known),
  });
};

type LabelChange =
  | { readonly from: null; readonly to: string }
  | { readonly from: string; readonly to: string | null };

const foldersAfter = (folders: readonly Folder[], change: LabelChange) => {
  if (change.from === null) {
    return folders.some(({ id }) => id === labelFolder(change.to))
      ? folders
      : [...folders, emptyLabel(change.to)];
  }

  return folders.flatMap((folder) => {
    const id = folderAfter(folder.id, change);
    const name = labelOf(id);

    if (id === folder.id) {
      return [folder];
    }

    return name === null
      ? []
      : [Folder.make(Struct.assign(folder, { id, name }))];
  });
};

/**
 * Shows a label of `account` as Gmail just changed it, and keeps it so while the listings of Gmail lag behind: created
 * when `from` is `null`, deleted when `to` is `null`, else renamed with those under it.
 */
export const showLabelChange = (
  queryClient: QueryClient,
  account: string,
  change: LabelChange
) => {
  const { queryKey } = foldersQuery(account);
  const before = queryClient.getQueryData(queryKey);
  const after = foldersAfter(before ?? [], change);

  expectLabels(queryClient, account, { after, before: before ?? [] });

  if (before !== undefined) {
    queryClient.setQueryData(queryKey, Arr.sort(after, folderOrder));
  }
};
