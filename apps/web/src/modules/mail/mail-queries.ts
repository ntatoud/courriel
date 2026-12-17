import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";
import type { InfiniteData, Query, QueryClient } from "@tanstack/react-query";

import type { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

import { api } from "#/lib/api.ts";
import { withExpectedLabels } from "#/modules/mail/expected-labels.ts";
import {
  foldersWithoutHidden,
  listWithoutHidden,
  withoutHidden,
} from "#/modules/mail/hidden-drafts.ts";
import { retryRead } from "#/modules/mail/retry-read.ts";

const NEW_MAIL_CHECK_MS = 60_000;

const KEPT_MS = 86_400_000;

const REFUSED = "MailCredentialsRefused";

type Failure = { readonly _tag: string } | null;

/** Whether Google no longer takes the app password of the account. */
export const isRefused = (error: Failure) => error?._tag === REFUSED;

// WARNING: each try with a refused password is a failed login, which Google may lock the account for.
const reading = {
  enabled: ({ state }: { readonly state: { readonly error: Failure } }) =>
    !isRefused(state.error),
  retry: retryRead,
};

export const isLoaded = ({ state }: Query) => state.data !== undefined;

/** Whether what is shown is being read again, or is to be: drawing a change in it makes TanStack Query forget that. */
export const isReadDue = (query: Query) =>
  isLoaded(query) &&
  (query.state.isInvalidated || query.state.fetchStatus !== "idle");

export const foldersQuery = (account: string) => {
  const input = { query: { account } };

  const options = api.mail.folders.queryOptions({
    ...reading,
    input,
    refetchInterval: NEW_MAIL_CHECK_MS,
    refetchIntervalInBackground: true,
  });

  return queryOptions({
    ...options,
    queryFn: async ({ client, signal }) =>
      foldersWithoutHidden(
        client,
        account,
        withExpectedLabels(client, account, {
          listed: await api.mail.folders.fetch(input, { signal }),
          shown: client.getQueryData(options.queryKey) ?? [],
        })
      ),
  });
};

export const conversationsKey = (
  account: string,
  folder: string,
  search = ""
) =>
  api.mail.conversations.key({
    input: { query: { account, folder, ...(search !== "" && { search }) } },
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
export const conversationsQuery = (
  account: string,
  folder: string,
  search: string
) =>
  infiniteQueryOptions({
    ...reading,
    ...(search === "" && { gcTime: KEPT_MS }),
    getNextPageParam: ({ next }: ConversationList) => next,
    initialPageParam: FIRST_PAGE,
    placeholderData: keepPreviousData,
    queryFn: async ({
      client,
      pageParam,
      signal,
    }: {
      client: QueryClient;
      pageParam: Page;
      signal: AbortSignal;
    }) =>
      listWithoutHidden(
        client,
        { account, folder },
        await api.mail.conversations.fetch(
          {
            query: {
              account,
              folder,
              ...(pageParam !== null && { before: pageParam }),
              ...(search !== "" && { search }),
            },
          },
          { signal }
        )
      ),
    queryKey: conversationsKey(account, folder, search),
    refetchInterval: search === "" && NEW_MAIL_CHECK_MS,
    select: distinct,
  });

export const conversationQuery = (
  account: string,
  folder: string,
  id: string
) => {
  const input = { params: { id }, query: { account, folder } };

  return queryOptions({
    ...api.mail.conversation.queryOptions({ ...reading, input }),
    queryFn: async ({ client, signal }) =>
      withoutHidden(
        client,
        await api.mail.conversation.fetch(input, { signal })
      ),
  });
};

export const contactsQuery = (account: string) =>
  api.mail.contacts.queryOptions({
    ...reading,
    input: { query: { account } },
    staleTime: Infinity,
  });

const ofAccount = (account: string) =>
  ({ input: { query: { account } }, type: "query" }) as const;

const mailKeys = (account: string) => [
  api.mail.folders.key(ofAccount(account)),
  api.mail.conversations.key(ofAccount(account)),
  api.mail.conversation.key(ofAccount(account)),
];

export const accountKeys = (account: string) => [
  ...mailKeys(account),
  api.mail.contacts.key(ofAccount(account)),
];

export const refreshMail = async (
  queryClient: QueryClient,
  account: string
) => {
  await Promise.all(
    mailKeys(account).map(async (queryKey) => {
      await queryClient.invalidateQueries({ queryKey });
    })
  );
};

export const restartMail = async (
  queryClient: QueryClient,
  account: string
) => {
  await Promise.all(
    accountKeys(account).map(async (queryKey) => {
      await queryClient.resetQueries({ queryKey });
    })
  );
};
