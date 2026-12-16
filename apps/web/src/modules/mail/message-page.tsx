import { RiArrowLeftLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import { formatDateTime } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";

import { api } from "#/lib/api.ts";
import { PageHeader } from "#/modules/app/page-header.tsx";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { MessageBody } from "#/modules/mail/message-body.tsx";
import { retryRead } from "#/modules/mail/retry-read.ts";
import { senderName } from "#/modules/mail/sender-name.ts";

export const MessagePage = ({
  page,
  uid,
}: {
  readonly page: number;
  readonly uid: number;
}) => (
  <div className="flex flex-1 flex-col gap-4">
    <Link
      className={buttonVariants({
        className: "self-start",
        size: "sm",
        variant: "ghost",
      })}
      search={{ page }}
      to="/"
    >
      <RiArrowLeftLine aria-hidden data-icon="inline-start" />
      {m.mail_back()}
    </Link>
    <QueryStates
      messages={{
        loadFailed: m.mail_message_failed,
        loading: m.mail_message_loading,
      }}
      options={api.mail.message.queryOptions({
        input: { params: { uid } },
        retry: retryRead,
      })}
      skeleton={<Skeleton aria-hidden="true" className="h-96" />}
    >
      {({ attachments, date, from, html, subject, text, to }) => (
        <article className="flex flex-1 flex-col gap-6">
          <PageHeader title={subject || m.mail_no_subject()} />
          <div className="text-muted-foreground flex flex-col gap-1 text-sm break-words">
            <p className="text-foreground font-medium">{senderName(from)}</p>
            {to.length === 0 ? null : (
              <p>{m.mail_to({ names: to.map(senderName).join(", ") })}</p>
            )}
            {date === null ? null : (
              <time dateTime={date.toISOString()}>{formatDateTime(date)}</time>
            )}
            {attachments.length === 0 ? null : (
              <p>{m.mail_attachments({ names: attachments.join(", ") })}</p>
            )}
          </div>
          <MessageBody html={html} text={text} />
        </article>
      )}
    </QueryStates>
  </div>
);
