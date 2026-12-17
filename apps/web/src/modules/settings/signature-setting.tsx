import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { Textarea } from "@courriel/ui/textarea";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { keepSignature, keptSignature } from "#/modules/compose/signature.ts";
import { AccountsLoading } from "#/modules/settings/accounts-loading.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const AccountSignature = ({
  account,
  label,
}: {
  readonly account: string;
  readonly label: string;
}) => {
  const [text, setText] = useState(() => keptSignature(account));

  return (
    <SettingsRow description={m.signature_description()} label={label}>
      <Textarea
        onChange={({ target }) => {
          setText(target.value);
          keepSignature(account, target.value);
        }}
        placeholder={m.signature_placeholder()}
        value={text}
      />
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
