import { useQueries } from "@tanstack/react-query";

import { foldersQuery, isRefused } from "#/modules/mail/mail-queries.ts";

/** What waits in the inbox of each account, and whether Google still takes its app password. */
export const useAccountStates = (
  accounts: readonly { readonly email: string }[]
) => {
  const results = useQueries({
    queries: accounts.map(({ email }) => foldersQuery(email)),
  });

  return accounts.map(({ email }, index) => {
    const result = results[index];

    return {
      email,
      isRefused: isRefused(result?.error ?? null),
      unread: result?.data?.find(({ id }) => id === "inbox")?.unread ?? 0,
    };
  });
};

export const unreadIn = (states: readonly { readonly unread: number }[]) => {
  let total = 0;

  for (const { unread } of states) {
    total += unread;
  }

  return total;
};
