import { RiArrowLeftLine } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Array as Arr, Option, pipe } from "effect";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import { labelOf } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";
import { Badge } from "@courriel/ui/badge";
import { buttonVariants } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";

import { api } from "#/lib/api.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ReplyBar } from "#/modules/compose/reply-bar.tsx";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";
import { MessageCard } from "#/modules/mail/message-card.tsx";
import { TriageBar } from "#/modules/mail/triage-bar.tsx";
import { useReadOnOpen } from "#/modules/mail/use-read-on-open.ts";

const ConversationSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-4">
    <Skeleton className="h-7 w-3/5" />
    <Skeleton className="h-64" />
  </div>
);

const Messages = ({
  conversation,
  email,
  folder,
}: {
  readonly conversation: Conversation;
  readonly email: string;
  readonly folder: string;
}) => {
  useReadOnOpen(summaryOf(conversation));

  const { folders, messages, subject } = conversation;

  return (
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
};

const summaryOf = ({ folders, id, messages }: Conversation) => ({
  folders,
  id,
  starred: messages.some(({ starred }) => starred),
  unread: messages.some(({ unread }) => unread),
});

const lastSentOf = ({ messages }: Conversation) =>
  pipe(
    messages,
    Arr.findLast(({ draft }) => !draft),
    Option.getOrUndefined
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
  const { data: conversation } = useQuery(conversationQuery(folder, id));

  const last = conversation && lastSentOf(conversation);

  return (
    <>
      <div className="window-drag pl-window-buttons-2 flex h-14 shrink-0 items-center justify-between gap-1 border-b pr-2 md:px-6">
        <Link
          aria-label={m.mail_back()}
          className={`${buttonVariants({ size: "icon", variant: "ghost" })} md:hidden`}
          params={{ folder }}
          search
          to="/mail/$folder"
        >
          <RiArrowLeftLine aria-hidden />
        </Link>
        {conversation === undefined ? (
          <Skeleton aria-hidden="true" className="h-8 w-44" />
        ) : (
          <TriageBar conversations={[summaryOf(conversation)]} />
        )}
        {last === undefined ? null : (
          <ReplyBar email={email} folder={folder} message={last} />
        )}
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
            {(loaded) => (
              <Messages conversation={loaded} email={email} folder={folder} />
            )}
          </QueryStates>
        </div>
      </div>
    </>
  );
};
