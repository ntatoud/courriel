import { createContext, use } from "react";

export const AccountContext = createContext<string | null>(null);

/** The address of the account whose mail is on screen; only under `MailShell`. */
export const useAccount = () => {
  const account = use(AccountContext);

  if (account === null) {
    throw new Error("useAccount is called outside MailShell");
  }

  return account;
};
