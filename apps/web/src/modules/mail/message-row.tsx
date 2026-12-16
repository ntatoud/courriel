import { Link } from "@tanstack/react-router";

import type { MessageSummary } from "@courriel/contracts/mail/message-summary";
import { formatDate } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";

import { senderName } from "#/modules/mail/sender-name.ts";

export const MessageRow = ({
  message: { date, from, read, subject, uid },
  page,
}: {
  readonly message: MessageSummary;
  readonly page: number;
}) => (
  <li>
    <Link
      className={`hover:bg-row-hover focus-visible:ring-ring/50 flex flex-col gap-1 px-4 py-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-inset ${read ? "text-muted-foreground" : "font-semibold"}`}
      params={{ uid: String(uid) }}
      preload={false}
      search={{ page }}
      to="/messages/$uid"
    >
      <span className="flex items-baseline gap-4">
        {read ? null : <span className="sr-only">{m.mail_unread()}</span>}
        <span className="min-w-0 flex-1 truncate">{senderName(from)}</span>
        {date === null ? null : (
          <time
            className="shrink-0 text-xs tabular-nums"
            dateTime={date.toISOString()}
          >
            {formatDate(date)}
          </time>
        )}
      </span>
      <span className="truncate">{subject || m.mail_no_subject()}</span>
    </Link>
  </li>
);
