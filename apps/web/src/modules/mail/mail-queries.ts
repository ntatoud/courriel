import { infiniteQueryOptions, keepPreviousData } from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";

import type { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

import { api } from "#/lib/api.ts";
import { retryRead } from "#/modules/mail/retry-read.ts";

const NEW_MAIL_CHECK_MS = 60_000;

export const foldersQuery = () =>
  api.mail.folders.queryOptions({
    refetchInterval: NEW_MAIL_CHECK_MS,
    refetchIntervalInBackground: true,
    retry: retryRead,
  });

export const conversationsKey = (folder: string, search = "") =>
  api.mail.conversations.key({
    input: { query: { folder, ...(search !== "" && { search }) } },
    type: "query",
  });

type Page = number | null;

const FIRST_PAGE: Page = null;

const distinct = ({ pages }: InfiniteData<ConversationList, Page>) => {
  const found = new Map<string, ConversationSummary>();

  for (const { conversations } of pages) {
    for (const conversation of conversations) {
      if (!found.has(conversation.id)) {
        found.set(conversation.id, conversation);
      }
    }
  }

  return [...found.values()];
};

/** The conversations of a folder, loaded a page at a time, each once: a page may repeat one of the page before. */
export const conversationsQuery = (folder: string, search: string) =>
  infiniteQueryOptions({
    getNextPageParam: ({ next }: ConversationList) => next,
    initialPageParam: FIRST_PAGE,
    placeholderData: keepPreviousData,
    queryFn: async ({
      pageParam,
      signal,
    }: {
      pageParam: Page;
      signal: AbortSignal;
    }) =>
      await api.mail.conversations.fetch(
        {
          query: {
            folder,
            ...(pageParam !== null && { before: pageParam }),
            ...(search !== "" && { search }),
          },
        },
        { signal }
      ),
    queryKey: conversationsKey(folder, search),
    refetchInterval: search === "" && NEW_MAIL_CHECK_MS,
    retry: retryRead,
    select: distinct,
  });

export const conversationQuery = (folder: string, id: string) =>
  api.mail.conversation.queryOptions({
    input: { params: { id }, query: { folder } },
    retry: retryRead,
  });
