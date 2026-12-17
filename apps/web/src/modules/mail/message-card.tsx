import { useState } from "react";

import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { formatDateTime } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Avatar, AvatarFallback } from "@courriel/ui/avatar";

import { DraftBar } from "#/modules/compose/draft-bar.tsx";
import { MessageMenu } from "#/modules/compose/message-menu.tsx";
import { AttachmentList } from "#/modules/mail/attachment-list.tsx";
import { fullName, initialOf } from "#/modules/mail/correspondents.ts";
import { MessageBody } from "#/modules/mail/message-body.tsx";

const PREVIEW_LENGTH = 200;

const previewOf = ({ html, text }: ConversationMessage) =>
  (text ?? html?.replaceAll(/<style.*?<\/style>|<[^>]*>/gsu, " ") ?? "").slice(
    0,
    PREVIEW_LENGTH
  );

const Recipients = ({
  email,
  message: { bcc, cc, to },
}: {
  readonly email: string;
  readonly message: ConversationMessage;
}) => {
  const said = [
    { people: to, say: m.mail_to_details },
    { people: cc, say: m.mail_cc_details },
    { people: bcc, say: m.mail_bcc_details },
  ].flatMap(({ people, say }) =>
    people.length === 0
      ? []
      : [
          say({
            names: people.map((person) => fullName(person, email)).join(", "),
          }),
        ]
  );

  return (
    <p className="text-muted-foreground min-w-0 flex-1 text-xs break-words">
      {said.join(" · ")}
    </p>
  );
};

export const MessageCard = ({
  email,
  folder,
  defaultOpen,
  message,
}: {
  readonly email: string;
  readonly folder: string;
  readonly defaultOpen: boolean;
  readonly message: ConversationMessage;
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const { attachments, date, draft, from, html, text, unsubscribe } = message;
  const name = fullName(from, email);

  return (
    <div className="bg-card overflow-hidden rounded-lg border">
      <div className="hover:bg-row-hover relative flex items-start gap-3 px-4 py-3">
        <Avatar>
          <AvatarFallback>{initialOf(from)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-3 text-sm">
            <button
              aria-expanded={isOpen}
              aria-label={
                isOpen
                  ? m.mail_message_collapse({ name })
                  : m.mail_message_expand({ name })
              }
              className="focus-visible:after:ring-ring/50 min-w-0 flex-1 cursor-pointer truncate text-left font-medium outline-none select-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-inset"
              onClick={() => {
                setIsOpen(!isOpen);
              }}
              title={from?.address}
              type="button"
            >
              {name}
              {draft ? (
                <span className="text-destructive ml-2 text-xs font-normal">
                  {m.mail_draft()}
                </span>
              ) : null}
            </button>
            {date === null ? null : (
              <time
                className="text-muted-foreground shrink-0 text-xs tabular-nums"
                dateTime={date.toISOString()}
              >
                {formatDateTime(date)}
              </time>
            )}
          </div>
          <div className="flex items-start gap-3">
            {isOpen ? (
              <Recipients email={email} message={message} />
            ) : (
              <p className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
                {previewOf(message)}
              </p>
            )}
            {draft ? null : (
              <MessageMenu
                email={email}
                folder={folder}
                message={message}
                name={name}
              />
            )}
          </div>
        </div>
      </div>
      {isOpen ? (
        <div className="flex flex-col gap-4 px-4 pt-1 pb-4">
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
