import { RiDeleteBinLine, RiEditLine } from "@remixicon/react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { useCompose } from "#/modules/compose/compose-context.ts";
import { reopenedDraft } from "#/modules/compose/draft.ts";
import { useOffline } from "#/modules/offline/connection.ts";

export const DraftBar = ({
  folder,
  message,
}: {
  readonly folder: string;
  readonly message: ConversationMessage;
}) => {
  const account = useAccount();
  const { discard, write } = useCompose();
  const isOffline = useOffline();

  return (
    <div className="flex gap-2">
      <Button
        onClick={() => {
          write(reopenedDraft(message, { account, folder }));
        }}
      >
        <RiEditLine aria-hidden />
        {m.compose_resume()}
      </Button>
      <Button
        aria-label={m.compose_discard()}
        disabled={isOffline}
        focusableWhenDisabled
        onClick={() => {
          discard(reopenedDraft(message, { account, folder }));
        }}
        size="icon"
        variant="ghost"
      >
        <RiDeleteBinLine aria-hidden />
      </Button>
    </div>
  );
};
