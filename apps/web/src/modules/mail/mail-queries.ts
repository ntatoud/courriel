import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
} from "@tanstack/react-query";
import type { InfiniteData, Query, QueryClient } from "@tanstack/react-query";

import { categoryOf } from "@courriel/contracts/mail/category";
import type { Category } from "@courriel/contracts/mail/category";
import type { ConversationGroup } from "@courriel/contracts/mail/conversation-group";
import type { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

import { api } from "#/lib/api.ts";
import { runFilters } from "#/modules/filters/run-filters.ts";
import { withExpectedLabels } from "#/modules/mail/expected-labels.ts";
import {
  foldersWithoutHidden,
  listWithoutHidden,
  withoutHidden,
} from "#/modules/mail/hidden-drafts.ts";
import {
  conversationWithPending,
  foldersWithPending,
  listWithPending,
} from "#/modules/mail/pending-changes.ts";

const NEW_MAIL_CHECK_MS = 60_000;

const KEPT_MS = 86_400_000;

const MAX_RETRIES = 3;

const REFUSED = "MailCredentialsRefused";

const FINAL = new Set([
  "ConversationNotFound",
  "FolderNotFound",
  REFUSED,
  "MailNotConnected",
]);

const retryRead = (failures: number, error: { readonly _tag: string }) =>
  failures < MAX_RETRIES && !FINAL.has(error._tag);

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

const isOfInbox = (folder: string) =>
  folder === "inbox" || categoryOf(folder) !== null;

const refreshFiled = (queryClient: QueryClient, account: string) => {
  const cache = queryClient.getQueryCache();

  const waiting = new Set(
    [foldersKey(account), conversationsKey(account, "inbox")].flatMap(
      (queryKey) => cache.findAll({ fetchStatus: "fetching", queryKey })
    )
  );

  for (const queryKey of mailKeys(account)) {
    void queryClient.invalidateQueries({
      predicate: (query) => !waiting.has(query),
      queryKey,
    });
  }
};

const fileNewMail = async (queryClient: QueryClient, account: string) => {
  await runFilters(queryClient, account, () => {
    refreshFiled(queryClient, account);
  });
};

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
    queryFn: async ({ client, signal }) => {
      await fileNewMail(client, account);

      const shown = client.getQueryData(options.queryKey) ?? [];

      return foldersWithoutHidden(
        client,
        account,
        withExpectedLabels(client, account, {
          listed: foldersWithPending(client, account, {
            answered: await api.mail.folders.fetch(input, { signal }),
            shown,
          }),
          shown,
        })
      );
    },
  });
};

/** The lists of `folder`: those of every search, unless one is given. */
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

/** What a listing asks the API of `folder`: only the inbox is sorted into categories. */
export const listingOf = (
  account: string,
  folder: string,
  search: string,
  grouped: readonly Category[]
) => ({
  account,
  folder,
  ...(search !== "" && { search }),
  ...(isOfInbox(folder) && grouped.length > 0 && { grouped }),
});

type Pages = InfiniteData<ConversationList, Page>;

const distinct = ({ pages }: Pages) => {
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

export interface ConversationEntry {
  readonly conversation: ConversationSummary;
  readonly date: Date | null;
  readonly group?: never;
}

export interface GroupEntry {
  readonly conversation?: never;
  readonly date: Date | null;
  readonly group: ConversationGroup;
}

const timeOf = ({ date }: ConversationEntry | GroupEntry) =>
  date?.getTime() ?? 0;

const withGroups = (data: Pages) => {
  const isWhole = data.pages.at(-1)?.next === null;

  let entries: readonly (ConversationEntry | GroupEntry)[] = distinct(data).map(
    (conversation) => ({ conversation, date: conversation.date })
  );

  for (const group of data.pages[0]?.groups ?? []) {
    const entry = { date: group.date, group };
    const at = entries.findIndex((other) => timeOf(other) <= timeOf(entry));

    if (at !== -1 || isWhole) {
      const before = at === -1 ? entries.length : at;
      entries = [...entries.slice(0, before), entry, ...entries.slice(before)];
    }
  }

  return entries;
};

const listQuery = <Shown>(
  listing: ReturnType<typeof listingOf>,
  select: (data: Pages) => Shown
) =>
  infiniteQueryOptions({
    ...reading,
    ...(listing.search === undefined && { gcTime: KEPT_MS }),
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
    }) => {
      if (isOfInbox(listing.folder) && pageParam === null) {
        await fileNewMail(client, listing.account);
      }

      const answered = await api.mail.conversations.fetch(
        {
          query: {
            ...listing,
            ...(pageParam !== null && { before: pageParam }),
          },
        },
        { signal }
      );

      return listWithoutHidden(
        client,
        { account: listing.account, folder: listing.folder },
        listWithPending(
          client,
          {
            account: listing.account,
            folder: listing.folder,
            isFirst: pageParam === FIRST_PAGE,
          },
          answered
        )
      );
    },
    queryKey: api.mail.conversations.key({
      input: { query: listing },
      type: "query",
    }),
    refetchInterval: listing.search === undefined && NEW_MAIL_CHECK_MS,
    select,
  });

/** The conversations of a folder, loaded a page at a time, each once: a page may repeat one of the page before. */
export const conversationsQuery = (...listing: Parameters<typeof listingOf>) =>
  listQuery(listingOf(...listing), distinct);

/** `conversationsQuery` with each group at the place of its newest message: one older than what is loaded waits for its page. */
export const entriesQuery = (...listing: Parameters<typeof listingOf>) =>
  listQuery(listingOf(...listing), withGroups);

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
        conversationWithPending(
          client,
          account,
          await api.mail.conversation.fetch(input, { signal })
        )
      ),
  });
};

export const contactsQuery = (account: string) =>
  api.mail.contacts.queryOptions({
    ...reading,
    input: { query: { account } },
    staleTime: Infinity,
  });

export const subscriptionsQuery = (account: string) =>
  api.mail.subscriptions.queryOptions({
    ...reading,
    input: { query: { account } },
  });

const ofAccount = (account: string) =>
  ({ input: { query: { account } }, type: "query" }) as const;

export const foldersKey = (account: string) =>
  api.mail.folders.key(ofAccount(account));

export const accountConversationsKey = (account: string) =>
  api.mail.conversations.key(ofAccount(account));

export const conversationKey = (account: string) =>
  api.mail.conversation.key(ofAccount(account));

const mailKeys = (account: string) => [
  foldersKey(account),
  accountConversationsKey(account),
  conversationKey(account),
  api.mail.subscriptions.key(ofAccount(account)),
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
