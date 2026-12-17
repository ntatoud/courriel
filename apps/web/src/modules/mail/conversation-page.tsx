import { RiArrowLeftLine } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import { labelOf } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";
import { Badge } from "@courriel/ui/badge";
import { buttonVariants } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";

import { api } from "#/lib/api.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";
import { MessageCard } from "#/modules/mail/message-card.tsx";

const ConversationSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-4">
    <Skeleton className="h-7 w-3/5" />
    <Skeleton className="h-64" />
  </div>
);

const Messages = ({
  conversation: { folders, messages, subject },
  email,
  folder,
}: {
  readonly conversation: Conversation;
  readonly email: string;
  readonly folder: string;
}) => (
  <article className="flex flex-col gap-4">
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h1 className="font-heading text-xl font-semibold text-balance break-words">
        {subject || m.mail_no_subject()}
      </h1>
      {folders.map((id) => {
        const label = labelOf(id);

        return label === null ? null : (
          <Badge key={id} variant="secondary">
            {label}
          </Badge>
        );
      })}
    </header>
    <ol className="flex flex-col gap-3">
      {messages.map((message, index) => (
        <li key={message.uid}>
          <MessageCard
            email={email}
            folder={folder}
            defaultOpen={
              index === messages.length - 1 || message.unread || message.draft
            }
            message={message}
          />
        </li>
      ))}
    </ol>
  </article>
);

export const ConversationPage = ({
  folder,
  id,
}: {
  readonly folder: string;
  readonly id: string;
}) => {
  const account = useQuery(api.mail.account.queryOptions());
  const email = account.data?.email ?? "";

  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-1 border-b px-2 md:hidden">
        <Link
          aria-label={m.mail_back()}
          className={buttonVariants({ size: "icon", variant: "ghost" })}
          params={{ folder }}
          to="/mail/$folder"
        >
          <RiArrowLeftLine aria-hidden />
        </Link>
      </div>
      <div
        className="pb-safe-8 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-6 md:px-8"
        key={id}
      >
        <div className="mx-auto max-w-3xl">
          <QueryStates
            messages={{
              loadFailed: m.mail_message_failed,
              loading: m.mail_message_loading,
            }}
            options={conversationQuery(folder, id)}
            skeleton={<ConversationSkeleton />}
          >
            {(conversation) => (
              <Messages
                conversation={conversation}
                email={email}
                folder={folder}
              />
            )}
          </QueryStates>
        </div>
      </div>
    </>
  );
};
