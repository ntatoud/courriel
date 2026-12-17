import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useId } from "react";

import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import {
  unreadIn,
  useAccountStates,
} from "#/modules/accounts/use-account-states.ts";
import { AccountSetting } from "#/modules/settings/account-setting.tsx";
import { AccountsLoading } from "#/modules/settings/accounts-loading.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

export const AccountsSetting = () => {
  const descriptionId = useId();
  const { data: accounts } = useQuery(accountsQuery());
  const states = useAccountStates(accounts ?? []);
  const isEmpty = accounts?.length === 0;

  return (
    <>
      {accounts === undefined ? (
        <AccountsLoading label={m.settings_account()} />
      ) : null}
      {states.map(({ email, isRefused }) => (
        <AccountSetting
          email={email}
          isRefused={isRefused}
          key={email}
          unreadElsewhere={unreadIn(
            states.filter((other) => other.email !== email)
          )}
        />
      ))}
      <SettingsRow
        description={
          isEmpty ? m.settings_no_account() : m.settings_add_description()
        }
        descriptionId={descriptionId}
        label={m.accounts_add()}
      >
        <Link
          aria-describedby={descriptionId}
          className={buttonVariants({ variant: "outline" })}
          to="/connect"
        >
          {m.accounts_add()}
        </Link>
      </SettingsRow>
    </>
  );
};
