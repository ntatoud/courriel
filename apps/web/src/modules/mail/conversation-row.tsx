import { RiAttachment2, RiStarFill } from "@remixicon/react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { constVoid } from "effect/Function";

import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { labelOf } from "@courriel/contracts/mail/folder";
import { formatMoment } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { Badge } from "@courriel/ui/badge";

import { namesOf } from "#/modules/mail/correspondents.ts";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";
import { RowActions } from "#/modules/mail/row-actions.tsx";
import { RowCheckbox } from "#/modules/mail/row-checkbox.tsx";

const Labels = ({
  folders,
  shown,
}: {
  readonly folders: readonly string[];
  readonly shown: string;
}) =>
  folders.map((id) => {
    const label = labelOf(id);

    return label === null || id === shown ? null : (
      <Badge className="max-w-28" key={id} variant="secondary">
        <span className="truncate">{label.split("/").at(-1)}</span>
      </Badge>
    );
  });

const Who = ({
  conversation: { count, hasDraft, senders, to },
  email,
  folder,
}: {
  readonly conversation: ConversationSummary;
  readonly email: string;
  readonly folder: string;
}) => {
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

/** Pointing at a conversation, or reaching it with the keyboard, already reads it: it opens at once. */
export const ConversationRow = ({
  conversation,
  email,
  folder,
  isSelected,
  isSelecting,
  now,
  onToggle,
}: {
  readonly conversation: ConversationSummary;
  readonly email: string;
  readonly folder: string;
  readonly isSelected: boolean;
  readonly isSelecting: boolean;
  readonly now: Date;
  readonly onToggle: (id: string, isRange: boolean) => void;
}) => {
  const queryClient = useQueryClient();

  const {
    date,
    folders,
    hasAttachments,
    id,
    snippet,
    starred,
    subject,
    unread,
  } = conversation;

  const readAhead = () => {
    queryClient.query(conversationQuery(folder, id)).catch(constVoid);
  };

  return (
    <li className="group/row contain-row relative">
      <Link
        className={`hover:bg-row-hover focus-visible:ring-ring/50 data-[status=active]:bg-row-selected relative flex flex-col gap-0.5 border-b py-2.5 pr-4 pl-9 text-sm outline-none select-none focus-visible:ring-3 focus-visible:ring-inset ${unread ? "font-semibold" : ""} ${isSelected ? "bg-row-selected" : ""}`}
        onFocus={readAhead}
        onPointerEnter={readAhead}
        params={{ conversation: id, folder }}
        to="/mail/$folder/$conversation"
      >
        {unread ? (
          <span
            className={`bg-primary absolute top-4.5 left-4 size-2 rounded-full ${isSelecting ? "opacity-0" : "pointer-fine:group-hover/row:opacity-0"}`}
          >
            <span className="sr-only">{m.mail_unread()}</span>
          </span>
        ) : null}
        <span className="flex items-baseline gap-3">
          <Who conversation={conversation} email={email} folder={folder} />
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
          <Labels folders={folders} shown={folder} />
        </span>
      </Link>
      <RowCheckbox
        isSelected={isSelected}
        isSelecting={isSelecting}
        onToggle={(isRange) => {
          onToggle(id, isRange);
        }}
      />
      {isSelecting ? null : (
        <RowActions conversation={conversation} folder={folder} />
      )}
    </li>
  );
};
