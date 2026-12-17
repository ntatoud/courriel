import { useId } from "react";

import { m } from "@courriel/i18n/messages";

import { EachAccount } from "#/modules/settings/each-account.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";
import { SignatureEditorPart } from "#/modules/signature/signature-editor-part.ts";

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
      <SignatureEditorPart
        account={account}
        descriptionId={descriptionId}
        label={label}
      />
    </SettingsRow>
  );
};

export const SignatureSetting = () => (
  <EachAccount
    description={m.signature_description()}
    label={m.signature_label()}
    labelOf={(email) => m.signature_label_of({ email })}
  >
    {(account, label) => <AccountSignature account={account} label={label} />}
  </EachAccount>
);
