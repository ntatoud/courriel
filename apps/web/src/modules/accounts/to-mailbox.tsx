import { Navigate } from "@tanstack/react-router";

import { accountToShow } from "#/modules/accounts/last-account.ts";
import type { MailSearch } from "#/modules/mail/mail-search.ts";

const NO_SEARCH: typeof MailSearch.Type = {};

export const ToMailbox = ({
  accounts,
  conversation,
  folder,
  search = NO_SEARCH,
}: {
  readonly accounts: readonly { readonly email: string }[];
  readonly conversation?: string | undefined;
  readonly folder: string;
  readonly search?: typeof MailSearch.Type;
}) => {
  const account = accountToShow(accounts);

  if (account === null) {
    return <Navigate replace to="/connect" />;
  }

  return conversation === undefined ? (
    <Navigate
      params={{ account, folder }}
      replace
      search={search}
      to="/mail/u/$account/$folder"
    />
  ) : (
    <Navigate
      params={{ account, conversation, folder }}
      replace
      search={search}
      to="/mail/u/$account/$folder/$conversation"
    />
  );
};
