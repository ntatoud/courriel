import { Navigate } from "@tanstack/react-router";

import type { Account } from "#/modules/accounts/account.ts";
import { accountToShow } from "#/modules/accounts/last-account.ts";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { keepSettings } from "#/modules/settings/settings-place.ts";
import type { SettingsSearch } from "#/modules/settings/settings-place.ts";

const NO_SEARCH: typeof MailSearch.Type = {};

export const ToMailbox = ({
  accounts,
  conversation,
  folder,
  search = NO_SEARCH,
}: {
  readonly accounts: readonly Account[];
  readonly conversation?: string | undefined;
  readonly folder: string;
  readonly search?: typeof MailSearch.Type;
}) => {
  const account = accountToShow(accounts);

  if (account === null) {
    return <Navigate replace search={keepSettings} to="/connect" />;
  }

  const toSearch = (current: typeof SettingsSearch.Type) => ({
    ...search,
    ...keepSettings(current),
  });

  return conversation === undefined ? (
    <Navigate
      params={{ account, folder }}
      replace
      search={toSearch}
      to="/mail/u/$account/$folder"
    />
  ) : (
    <Navigate
      params={{ account, conversation, folder }}
      replace
      search={toSearch}
      to="/mail/u/$account/$folder/$conversation"
    />
  );
};
