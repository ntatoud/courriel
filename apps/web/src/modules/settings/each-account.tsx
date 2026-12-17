import { useQuery } from "@tanstack/react-query";
import { Fragment, useId } from "react";
import type { ReactNode } from "react";

import { m } from "@courriel/i18n/messages";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { AccountsLoading } from "#/modules/settings/accounts-loading.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

/** A setting each account has its own of, under `label` when there is one account, else under the `labelOf` each. */
export const EachAccount = ({
  children,
  description,
  label,
  labelOf,
}: {
  readonly children: (account: string, label: string) => ReactNode;
  readonly description: string;
  readonly label: string;
  readonly labelOf: (email: string) => string;
}) => {
  const descriptionId = useId();
  const { data: accounts } = useQuery(accountsQuery());

  if (accounts === undefined) {
    return <AccountsLoading label={label} />;
  }

  if (accounts.length === 0) {
    return (
      <SettingsRow
        description={description}
        descriptionId={descriptionId}
        label={label}
      >
        <p className="text-muted-foreground text-sm">
          {m.settings_no_account()}
        </p>
      </SettingsRow>
    );
  }

  return accounts.map(({ email }) => (
    <Fragment key={email}>
      {children(email, accounts.length === 1 ? label : labelOf(email))}
    </Fragment>
  ));
};
