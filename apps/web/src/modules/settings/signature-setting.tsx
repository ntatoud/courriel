import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { Textarea } from "@courriel/ui/textarea";

import { keepSignature, keptSignature } from "#/modules/compose/signature.ts";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

export const SignatureSetting = () => {
  const [text, setText] = useState(keptSignature);

  return (
    <SettingsRow
      description={m.signature_description()}
      label={m.signature_label()}
    >
      <Textarea
        onChange={({ target }) => {
          setText(target.value);
          keepSignature(target.value);
        }}
        placeholder={m.signature_placeholder()}
        value={text}
      />
    </SettingsRow>
  );
};
