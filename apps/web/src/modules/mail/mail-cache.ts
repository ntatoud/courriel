import type { QueryClient } from "@tanstack/react-query";
import { Array as Arr, Order, Struct } from "effect";

import type { Category } from "@courriel/contracts/mail/category";
import { ConversationGroup } from "@courriel/contracts/mail/conversation-group";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import {
  Folder,
  folderOrder,
  labelFolder,
  labelOf,
} from "@courriel/contracts/mail/folder";

import { emptyLabel, expectLabels } from "#/modules/mail/expected-labels.ts";
import {
  pagesWithoutHidden,
  wholePages,
  withoutHidden,
} from "#/modules/mail/hidden-drafts.ts";
import type { Pages } from "#/modules/mail/hidden-drafts.ts";
import { folderAfter } from "#/modules/mail/label-folder.ts";
import type { Change, GroupAct } from "#/modules/mail/mail-act.ts";
import {
  changePages,
  inboxPlaceOf,
  markMessages,
  unreadAfter,
} from "#/modules/mail/mail-change.ts";
import {
  accountConversationsKey,
  conversationsKey,
  foldersKey,
} from "#/modules/mail/mail-queries.ts";
import { redrawMail } from "#/modules/mail/redraw-mail.ts";

export const knownConversations = (
  queryClient: QueryClient,
  account: string,
  ids: readonly string[]
) => {
  const asked = new Set(ids);
  const found = new Map<string, ConversationSummary>();

  for (const [, pages] of queryClient.getQueriesData<Pages>({
    queryKey: accountConversationsKey(account),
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
        ? markMessages(
            conversation,
            change.action,
            withoutHidden(queryClient, conversation)
          )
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
