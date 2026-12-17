import { RiAttachment2, RiStarFill } from "@remixicon/react";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { formatMoment } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { namesOf } from "#/modules/mail/correspondents.ts";
import { LabelBadge } from "#/modules/mail/label-badge.tsx";

const Who = ({
  conversation: { count, hasDraft, senders, to },
  folder,
}: {
  readonly conversation: ConversationSummary;
  readonly folder: string;
}) => {
  const email = useAccount();

  const isOutgoing =
    folder === "sent" || folder === "drafts" || senders.length === 0;

  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
      <span className="truncate">
        {isOutgoing
          ? m.mail_to_details({ names: namesOf(to, email) })
          : namesOf(senders, email)}
      </span>
      {count > 1 ? (
        <span className="text-muted-foreground text-xs font-normal tabular-nums">
          {count}
        </span>
      ) : null}
      {hasDraft ? (
        <span className="text-destructive text-xs font-normal">
          {m.mail_draft()}
        </span>
      ) : null}
    </span>
  );
};

export const RowText = ({
  conversation,
  folder,
  now,
}: {
  readonly conversation: ConversationSummary;
  readonly folder: string;
  readonly now: Date;
}) => {
  const { date, folders, hasAttachments, snippet, starred, subject } =
    conversation;

  return (
    <>
      <span className="flex items-baseline gap-3">
        <Who conversation={conversation} folder={folder} />
        {date === null ? null : (
          <time
            className="text-muted-foreground shrink-0 text-xs font-normal tabular-nums"
            dateTime={date.toISOString()}
          >
            {formatMoment(date, now)}
          </time>
        )}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate">
          {subject || m.mail_no_subject()}
        </span>
        {hasAttachments ? (
          <RiAttachment2
            aria-label={m.mail_has_attachments()}
            className="text-muted-foreground size-3.5 shrink-0"
          />
        ) : null}
        {starred ? (
          <RiStarFill
            aria-label={m.mail_starred()}
            className="text-warning size-3.5 shrink-0"
          />
        ) : null}
      </span>
      <span className="flex items-center gap-1.5 font-normal">
        <span className="text-muted-foreground min-w-0 flex-1 truncate">
          {snippet}
        </span>
        {folders.map((id) =>
          id === folder ? null : <LabelBadge id={id} isShort key={id} />
        )}
      </span>
    </>
  );
};
