import { useQuery } from "@tanstack/react-query";
import { Suspense, useId } from "react";

import { m } from "@courriel/i18n/messages";
import { Skeleton } from "@courriel/ui/skeleton";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { AccountsLoading } from "#/modules/settings/accounts-loading.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";
import { LazySignatureEditor } from "#/modules/signature/lazy-signature-editor.ts";

const AccountSignature = ({
  account,
  label,
}: {
  readonly account: string;
  readonly label: string;
}) => {
  const descriptionId = useId();

  return (
    <SettingsRow
      description={m.signature_description()}
      descriptionId={descriptionId}
      isWide
      label={label}
    >
      <Suspense
        fallback={
          <Skeleton aria-label={m.signature_loading()} className="h-48" />
        }
      >
        <LazySignatureEditor
          account={account}
          descriptionId={descriptionId}
          label={label}
        />
      </Suspense>
    </SettingsRow>
  );
};

export const SignatureSetting = () => {
  const { data: accounts } = useQuery(accountsQuery());

  if (accounts === undefined) {
    return <AccountsLoading label={m.signature_label()} />;
  }

  if (accounts.length === 0) {
    return (
      <SettingsRow
        description={m.signature_description()}
        descriptionId="signature"
        label={m.signature_label()}
      >
        <p className="text-muted-foreground text-sm">
          {m.settings_no_account()}
        </p>
      </SettingsRow>
    );
  }

  return accounts.map(({ email }) => (
    <AccountSignature
      account={email}
      key={email}
      label={
        accounts.length === 1
          ? m.signature_label()
          : m.signature_label_of({ email })
      }
    />
  ));
};
