import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { Textarea } from "@courriel/ui/textarea";

import { keepSignature, keptSignature } from "#/modules/compose/signature.ts";

export const SignatureSetting = () => {
  const [text, setText] = useState(keptSignature);

  return (
    <div className="flex w-full max-w-md flex-col gap-2">
      <Textarea
        aria-label={m.signature_label()}
        onChange={({ target }) => {
          setText(target.value);
          keepSignature(target.value);
        }}
        placeholder={m.signature_placeholder()}
        value={text}
      />
      <p className="text-muted-foreground text-sm">
        {m.signature_description()}
      </p>
    </div>
  );
};
