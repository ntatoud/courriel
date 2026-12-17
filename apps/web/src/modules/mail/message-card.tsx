import { useState } from "react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { formatDateTime } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Avatar, AvatarFallback } from "@courriel/ui/avatar";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { DraftBar } from "#/modules/compose/draft-bar.tsx";
import { MessageMenu } from "#/modules/compose/message-menu.tsx";
import { AttachmentList } from "#/modules/mail/attachment-list.tsx";
import { fullName, initialOf } from "#/modules/mail/correspondents.ts";
import { MessageBody } from "#/modules/mail/message-body.tsx";
import { MessageDetails } from "#/modules/mail/message-details.tsx";
import { RecipientsButton } from "#/modules/mail/recipients-button.tsx";
import { SenderAddress } from "#/modules/mail/sender-address.tsx";

const PREVIEW_LENGTH = 200;

const previewOf = ({ html, text }: ConversationMessage) =>
  (text ?? html?.replaceAll(/<style.*?<\/style>|<[^>]*>/gsu, " ") ?? "").slice(
    0,
    PREVIEW_LENGTH
  );

export const MessageCard = ({
  folder,
  defaultOpen,
  message,
}: {
  readonly folder: string;
  readonly defaultOpen: boolean;
  readonly message: ConversationMessage;
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const account = useAccount();
  const [isDetailed, setIsDetailed] = useState(false);
  const { attachments, date, draft, from, html, text, unsubscribe } = message;
  const name = fullName(from, account);

  return (
    <div className="bg-card overflow-hidden rounded-lg border">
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
              className="focus-visible:after:ring-ring/50 min-w-0 flex-1 cursor-pointer truncate text-left font-medium outline-none select-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-inset md:max-w-1/2 md:flex-none"
              onClick={() => {
                setIsOpen(!isOpen);
              }}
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
                onToggle={() => {
                  setIsDetailed(!isDetailed);
                }}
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
      {isOpen ? (
        <div className="flex flex-col gap-4 px-4 pt-1 pb-4">
          {isDetailed ? <MessageDetails message={message} /> : null}
          <MessageBody html={html} text={text} />
          <AttachmentList
            attachments={attachments}
            folder={folder}
            uid={message.uid}
          />
          {draft ? <DraftBar folder={folder} message={message} /> : null}
          {unsubscribe === null ? null : (
            <a
              className="text-muted-foreground hover:text-foreground self-start text-xs underline underline-offset-4"
              href={unsubscribe}
              rel="noreferrer"
              target="_blank"
            >
              {m.mail_unsubscribe()}
            </a>
          )}
        </div>
      ) : null}
    </div>
  );
};
