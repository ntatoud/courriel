import { useState } from "react";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";

import { DraftBar } from "#/modules/compose/draft-bar.tsx";
import { AttachmentList } from "#/modules/mail/attachment-list.tsx";
import { MessageBody } from "#/modules/mail/message-body.tsx";
import { MessageDetails } from "#/modules/mail/message-details.tsx";
import { MessageHeader } from "#/modules/mail/message-header.tsx";

export const MessageCard = ({
  conversation,
  folder,
  defaultOpen,
  message,
}: {
  readonly conversation: Conversation;
  readonly folder: string;
  readonly defaultOpen: boolean;
  readonly message: ConversationMessage;
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isDetailed, setIsDetailed] = useState(false);
  const { attachments, draft, html, text, unsubscribe } = message;

  return (
    <div className="bg-card overflow-hidden rounded-lg border">
      <MessageHeader
        folder={folder}
        isDetailed={isDetailed}
        isOpen={isOpen}
        message={message}
        onToggle={() => {
          setIsOpen(!isOpen);
        }}
        onToggleDetails={() => {
          setIsDetailed(!isDetailed);
        }}
      />
      {isOpen ? (
        <div className="flex flex-col gap-4 px-4 pt-1 pb-4">
          {isDetailed ? <MessageDetails message={message} /> : null}
          <MessageBody html={html} surface="card" text={text} />
          <AttachmentList
            attachments={attachments}
            folder={folder}
            uid={message.uid}
          />
          {draft ? (
            <DraftBar
              conversation={conversation}
              folder={folder}
              message={message}
            />
          ) : null}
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
