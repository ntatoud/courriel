import { useId } from "react";

import { m } from "@courriel/i18n/messages";
import { Skeleton } from "@courriel/ui/skeleton";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

/** The row of a setting each account has, until the accounts are known, or with a retry when they cannot be. */
export const AccountsLoading = ({ label }: { readonly label: string }) => {
  const descriptionId = useId();

  return (
    <SettingsRow description="" descriptionId={descriptionId} label={label}>
      <QueryStates
        inRow
        messages={{
          loadFailed: m.mail_account_failed,
          loading: m.mail_account_loading,
        }}
        options={accountsQuery()}
        skeleton={<Skeleton aria-hidden="true" className="h-9 w-60" />}
      >
        {() => <span />}
      </QueryStates>
    </SettingsRow>
  );
};
