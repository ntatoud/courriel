import type { QueryClient } from "@tanstack/react-query";
import { identity } from "effect";

import { CATEGORIES, categoryFolder } from "@courriel/contracts/mail/category";
import type { Conversation } from "@courriel/contracts/mail/conversation";
import type { Folder } from "@courriel/contracts/mail/folder";
import { FOLDER_ROLES } from "@courriel/contracts/mail/folder";

import { api } from "#/lib/api.ts";
import {
  foldersWithoutHidden,
  pagesWithoutHidden,
  wholeConversation,
  wholeFolder,
  wholePages,
  withoutHidden,
} from "#/modules/mail/hidden-drafts.ts";
import type { Pages } from "#/modules/mail/hidden-drafts.ts";
import { conversationsKey, foldersKey } from "#/modules/mail/mail-queries.ts";

export const conversationKey = (account: string) =>
  api.mail.conversation.key({ input: { query: { account } }, type: "query" });

/**
 * Draws again the mail of `account` this device has, changed from what Gmail answered, so that a hidden draft can
 * still come back. A conversation left as it was does not count as read anew.
 */
export const redrawMail = (
  queryClient: QueryClient,
  account: string,
  {
    conversation = identity,
    folder: changeFolder = identity,
    pages = identity,
  }: {
    readonly conversation?: (whole: Conversation) => Conversation;
    readonly folder?: (whole: Folder) => Folder;
    readonly pages?: (whole: Pages, folder: string) => Pages;
  } = {}
) => {
  const listed = { queryKey: foldersKey(account) };

  const folders = new Set<string>([
    ...FOLDER_ROLES,
    ...CATEGORIES.map((category) => categoryFolder(category)),
    ...queryClient
      .getQueriesData<readonly Folder[]>(listed)
      .flatMap(([, shown = []]) => shown.map(({ id }) => id)),
  ]);

  for (const folder of folders) {
    queryClient.setQueriesData<Pages>(
      { queryKey: conversationsKey(account, folder) },
      (shown) =>
        shown &&
        pagesWithoutHidden(
          queryClient,
          { account, folder },
          pages(wholePages(shown), folder)
        )
    );
  }

  queryClient.setQueriesData<readonly Folder[]>(
    listed,
    (shown) =>
      shown &&
      foldersWithoutHidden(
        queryClient,
        account,
        shown.map((folder) => changeFolder(wholeFolder(folder)))
      )
  );

  queryClient.setQueriesData<Conversation>(
    { queryKey: conversationKey(account) },
    (shown) => {
      const drawn =
        shown &&
        withoutHidden(queryClient, conversation(wholeConversation(shown)));

      return drawn === shown ? undefined : drawn;
    }
  );
};
