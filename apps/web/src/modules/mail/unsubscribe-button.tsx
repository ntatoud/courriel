import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { useTriage } from "#/modules/mail/triage-context.ts";

export const UnsubscribeButton = ({
  message,
}: {
  readonly message: ConversationMessage;
}) => {
  const { isOffline, unsubscribe } = useTriage();

  return message.unsubscribe === null ? null : (
    <Button
      className="text-muted-foreground hover:text-foreground -ml-2.5 self-start"
      disabled={isOffline}
      onClick={() => {
        void unsubscribe(message);
      }}
      size="xs"
      variant="link"
    >
      {m.mail_unsubscribe()}
    </Button>
  );
};
