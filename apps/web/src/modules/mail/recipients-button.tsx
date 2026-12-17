import { RiArrowDownSLine } from "@remixicon/react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { fullName } from "#/modules/mail/correspondents.ts";

const recipientsOf = ({ bcc, cc, to }: ConversationMessage, account: string) =>
  [
    { people: to, say: m.mail_to_details },
    { people: cc, say: m.mail_cc_details },
    { people: bcc, say: m.mail_bcc_details },
  ]
    .flatMap(({ people, say }) =>
      people.length === 0
        ? []
        : [
            say({
              names: people
                .map((person) => fullName(person, account))
                .join(", "),
            }),
          ]
    )
    .join(" · ");

export const RecipientsButton = ({
  isOpen,
  message,
  onToggle,
}: {
  readonly isOpen: boolean;
  readonly message: ConversationMessage;
  readonly onToggle: () => void;
}) => {
  const recipients = recipientsOf(message, useAccount());

  return (
    <div className="flex min-w-0 flex-1">
      <Button
        aria-expanded={isOpen}
        className="-ml-2.5 min-w-0 shrink after:top-0"
        onClick={onToggle}
        size="xs"
        variant="ghost"
      >
        <span className="text-muted-foreground min-w-0 truncate font-normal">
          <span className={recipients === "" ? "" : "sr-only"}>
            {m.mail_details()}{" "}
          </span>
          {recipients}
        </span>
        <RiArrowDownSLine
          aria-hidden
          className={`text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </Button>
    </div>
  );
};
