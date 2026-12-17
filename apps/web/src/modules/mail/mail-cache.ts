import type { QueryClient } from "@tanstack/react-query";
import { Array as Arr, Match, Order, Struct } from "effect";

import { categoryOf } from "@courriel/contracts/mail/category";
import type { Category } from "@courriel/contracts/mail/category";
import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationGroup } from "@courriel/contracts/mail/conversation-group";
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
import {
  pagesWithoutHidden,
  wholePages,
  withoutHidden,
} from "#/modules/mail/hidden-drafts.ts";
import type { Pages } from "#/modules/mail/hidden-drafts.ts";
import { folderAfter } from "#/modules/mail/label-folder.ts";
import { lastReceivedOf, lastSentOf } from "#/modules/mail/last-sent.ts";
import { isApart } from "#/modules/mail/mail-act.ts";
import type { Change, GroupAct } from "#/modules/mail/mail-act.ts";
import { conversationsKey, foldersKey } from "#/modules/mail/mail-queries.ts";
import { redrawMail } from "#/modules/mail/redraw-mail.ts";

type Action = Change["action"];

const inboxPlaceOf = ({ folders }: ConversationSummary) =>
  folders.find((id) => categoryOf(id) !== null) ?? "inbox";

const mailboxOf = (folder: string) =>
  categoryOf(folder) === null ? folder : "inbox";

export const leaves = (folder: string, action: Action) =>
  Match.valueTags(action, {
    Delete: () => true,
    File: ({ remove }) => remove.includes(mailboxOf(folder)),
    MarkRead: () => false,
    Restore: () => isApart(folder),
    Spam: () => folder !== "spam",
    Star: ({ starred }) => folder === "starred" && !starred,
    Trash: () => folder !== "trash",
  });

const reaches = (mailbox: string, action: Action) =>
  Match.valueTags(action, {
    Delete: () => false,
    File: ({ add }) => add.includes(mailbox),
    MarkRead: () => false,
    Restore: ({ folders }) => mailbox === "all" || folders.includes(mailbox),
    Spam: () => mailbox === "spam",
    Star: ({ starred }) => mailbox === "starred" && starred,
    Trash: () => mailbox === "trash",
  });

const enters = (
  folder: string,
  action: Action,
  conversation: ConversationSummary
) =>
  reaches(mailboxOf(folder), action) &&
  (mailboxOf(folder) !== "inbox" || inboxPlaceOf(conversation) === folder);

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

const unreadInAfter = (
  { folders, primary, unread, unreadIn }: ConversationSummary,
  { action, folder }: Pick<Change, "action" | "folder">
) => {
  const counting = (ids: readonly string[]) =>
    ids.filter((id) => id !== "inbox" || primary);

  const ifUnread = (ids: readonly string[]) => (unread ? ids : []);

  return Match.valueTags(action, {
    Delete: () => [],
    File: ({ add, remove }) => {
      const left = new Set(remove);

      return ifUnread(
        [...new Set([...unreadIn, ...counting(add)])].filter(
          (id) => !left.has(id)
        )
      );
    },
    MarkRead: ({ read }) =>
      read
        ? []
        : [
            ...new Set([
              ...unreadIn,
              ...(isApart(folder) ? [folder] : counting(folders)),
            ]),
          ],
    Restore: ({ folders: home }) => ifUnread(counting(home)),
    Spam: () => ifUnread(["spam"]),
    Star: () => unreadIn,
    Trash: () => ifUnread(["trash"]),
  });
};

const changed = (conversation: ConversationSummary, change: Change) => {
  const { action } = change;

  return ConversationSummary.make(
    Struct.assign(conversation, {
      folders: refiled(conversation.folders, action),
      starred: action._tag === "Star" ? action.starred : conversation.starred,
      unread: action._tag === "MarkRead" ? !action.read : conversation.unread,
      unreadIn: unreadInAfter(conversation, change),
    })
  );
};

/** `known` with the counts that hold each now that `change` is made: what an undo starts from. */
export const countedAfter = (
  known: readonly ConversationSummary[],
  change: Pick<Change, "action" | "folder">
) =>
  known.map((conversation) =>
    ConversationSummary.make(
      Struct.assign(conversation, {
        unreadIn: unreadInAfter(conversation, change),
      })
    )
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
  change: Change,
  known: readonly ConversationSummary[]
) => {
  const { action } = change;
  const asked = new Set(change.ids);

  const here = new Set(
    pages.pages.flatMap(({ conversations }) =>
      conversations.map(({ id }) => id)
    )
  );

  const arrivals = known.flatMap((conversation) =>
    here.has(conversation.id) || !enters(folder, action, conversation)
      ? []
      : [changed(conversation, change)]
  );

  return {
    ...pages,
    pages: pages.pages.map((list, index) => {
      const conversations = list.conversations.flatMap((conversation) => {
        if (!asked.has(conversation.id)) {
          return [conversation];
        }

        return leaves(folder, action) ? [] : [changed(conversation, change)];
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
  change: Change,
  known: readonly ConversationSummary[]
) => {
  const inIt = (ids: readonly string[]) => (ids.includes(id) ? 1 : 0);
  let after = unread;

  for (const conversation of known) {
    after +=
      inIt(unreadInAfter(conversation, change)) - inIt(conversation.unreadIn);
  }

  return Math.max(0, after);
};

const markMessages = (
  conversation: Conversation,
  action: Action,
  { account, shown }: { readonly account: string; readonly shown: Conversation }
) => {
  const newest = lastSentOf(shown) ?? shown.messages.at(-1);
  const received = lastReceivedOf(shown, account) ?? newest;

  return Conversation.make(
    Struct.assign(conversation, {
      folders: refiled(conversation.folders, action),
      messages: conversation.messages.map((message) => {
        if (action._tag === "MarkRead") {
          return ConversationMessage.make(
            Struct.assign(message, {
              unread: !action.read && message === received,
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
        const isPlaced = inboxPlaceOf(conversation) !== "inbox";

        if (
          asked.has(conversation.id) &&
          (isPlaced || !found.has(conversation.id))
        ) {
          found.set(conversation.id, conversation);
        }
      }
    }
  }

  return [...found.values()];
};

/**
 * Shows `change` as done in every list, count and conversation of `account` on this device, before Gmail answers. `known` are the
 * conversations as they were: one that comes back to a list is drawn from there. Only their `unreadIn` is of now.
 */
export const showChange = (
  queryClient: QueryClient,
  account: string,
  change: Change,
  known: readonly ConversationSummary[]
) => {
  const ids = new Set(change.ids);
  const asked = known.filter(({ id }) => ids.has(id));

  redrawMail(queryClient, account, {
    conversation: (conversation) =>
      ids.has(conversation.id)
        ? markMessages(conversation, change.action, {
            account,
            shown: withoutHidden(queryClient, conversation),
          })
        : conversation,
    folder: (folder) =>
      Folder.make(
        Struct.assign(folder, {
          unread: unreadAfter(folder, change, asked),
        })
      ),
    pages: (pages, folder) => changePages(pages, folder, change, asked),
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
  const lists = { queryKey: foldersKey(account) };

  const [latest] = Arr.sortWith(
    queryClient.getQueryCache().findAll(lists),
    ({ state }) => state.dataUpdatedAt,
    Order.flip(Order.Number)
  );

  const before =
    latest === undefined
      ? []
      : (queryClient.getQueryData<readonly Folder[]>(latest.queryKey) ?? []);

  expectLabels(queryClient, account, {
    after: foldersAfter(before, change),
    before,
  });

  queryClient.setQueriesData<readonly Folder[]>(
    lists,
    (folders) => folders && Arr.sort(foldersAfter(folders, change), folderOrder)
  );
};

/** Shows the group of a category as cleared, or as read, in the inbox on this device, before Gmail answers. */
export const showGroup = (
  queryClient: QueryClient,
  {
    account,
    act,
    category,
    query,
  }: {
    readonly account: string;
    readonly act: GroupAct;
    readonly category: Category;
    readonly query: string;
  }
) => {
  queryClient.setQueriesData<Pages>(
    { queryKey: conversationsKey(account, "inbox", query) },
    (data) =>
      data &&
      pagesWithoutHidden(
        queryClient,
        { account, folder: "inbox" },
        {
          ...data,
          pages: wholePages(data).pages.map((list) =>
            list.groups === undefined
              ? list
              : ConversationList.make(
                  Struct.assign(list, {
                    groups: list.groups.flatMap((group) => {
                      if (group.category !== category) {
                        return [group];
                      }

                      return act === "archive"
                        ? []
                        : [
                            ConversationGroup.make(
                              Struct.assign(group, { unread: 0 })
                            ),
                          ];
                    }),
                  })
                )
          ),
        }
      )
  );
};
