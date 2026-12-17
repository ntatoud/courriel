import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { formatDateTime } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Avatar, AvatarFallback } from "@courriel/ui/avatar";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { MessageMenu } from "#/modules/compose/message-menu.tsx";
import {
  fullName,
  initialOf,
  nameBesideAddress,
} from "#/modules/mail/correspondents.ts";
import { RecipientsButton } from "#/modules/mail/recipients-button.tsx";
import { SenderAddress } from "#/modules/mail/sender-address.tsx";

const PREVIEW_LENGTH = 200;

const previewOf = ({ html, text }: ConversationMessage) =>
  (text ?? html?.replaceAll(/<style.*?<\/style>|<[^>]*>/gsu, " ") ?? "").slice(
    0,
    PREVIEW_LENGTH
  );

export const MessageHeader = ({
  folder,
  isDetailed,
  isOpen,
  message,
  onToggle,
  onToggleDetails,
}: {
  readonly folder: string;
  readonly isDetailed: boolean;
  readonly isOpen: boolean;
  readonly message: ConversationMessage;
  readonly onToggle: () => void;
  readonly onToggleDetails: () => void;
}) => {
  const { date, draft, from } = message;
  const account = useAccount();
  const name = fullName(from, account);

  const isAddressOnly =
    from !== null && nameBesideAddress(from, account) === null;

  return (
    <div className="hover:bg-row-hover relative flex items-start gap-3 px-4 py-3">
      <Avatar>
        <AvatarFallback>{initialOf(from)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3 text-sm md:flex-nowrap">
          <button
            aria-expanded={isOpen}
            aria-label={
              isOpen
                ? m.mail_message_collapse({ name })
                : m.mail_message_expand({ name })
            }
            className={`focus-visible:after:ring-ring/50 min-w-0 cursor-pointer text-left font-medium outline-none select-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-inset ${isOpen && isAddressOnly ? "grow wrap-anywhere" : "flex-1 truncate md:max-w-1/2 md:flex-none"}`}
            onClick={onToggle}
            type="button"
          >
            {name}
            {draft ? (
              <span className="text-destructive ml-2 text-xs font-normal">
                {m.mail_draft()}
              </span>
            ) : null}
          </button>
          {isOpen ? <SenderAddress from={from} /> : null}
          {date === null ? null : (
            <time
              className="text-muted-foreground ml-auto shrink-0 text-xs tabular-nums"
              dateTime={date.toISOString()}
            >
              {formatDateTime(date)}
            </time>
          )}
        </div>
        <div className="flex items-start gap-3">
          {isOpen ? (
            <RecipientsButton
              isOpen={isDetailed}
              message={message}
              onToggle={onToggleDetails}
            />
          ) : (
            <p className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
              {previewOf(message)}
            </p>
          )}
          {draft ? null : (
            <MessageMenu folder={folder} message={message} name={name} />
          )}
        </div>
      </div>
    </div>
  );
};
