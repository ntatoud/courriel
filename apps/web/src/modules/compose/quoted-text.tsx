import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { MessageBody } from "#/modules/mail/message-body.tsx";

/** What the message answers or forwards, which goes after it as it is. */
export const QuotedText = ({
  isShownAtFirst,
  onRemove,
  quote,
}: {
  readonly isShownAtFirst: boolean;
  readonly onRemove: () => void;
  readonly quote: string;
}) => {
  const [choice, setChoice] = useState<boolean | null>(null);
  const isOpen = choice ?? isShownAtFirst;

  return quote === "" ? null : (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1">
        <Button
          aria-expanded={isOpen}
          aria-label={isOpen ? m.compose_quote_hide() : m.mail_quote()}
          onClick={() => {
            setChoice(!isOpen);
          }}
          size="xs"
          variant="secondary"
        >
          •••
        </Button>
        {isOpen ? (
          <Button onClick={onRemove} size="xs" variant="ghost">
            {m.compose_quote_remove()}
          </Button>
        ) : null}
      </div>
      {isOpen ? (
        <MessageBody html={quote} surface="popover" text={null} />
      ) : null}
    </div>
  );
};
