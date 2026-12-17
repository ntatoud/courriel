import type { Account } from "#/modules/accounts/account.ts";

const KEY = "last-account";

export const keepLastAccount = (account: string) => {
  localStorage.setItem(KEY, account);
};

export const forgetLastAccount = (account: string) => {
  if (localStorage.getItem(KEY) === account) {
    localStorage.removeItem(KEY);
  }
};

/** The account to show when none is asked for: the last used, else the first connected; `null` without any. */
export const accountToShow = (accounts: readonly Account[]) => {
  const last = localStorage.getItem(KEY);

  return (
    accounts.find(({ email }) => email === last)?.email ??
    accounts[0]?.email ??
    null
  );
};
