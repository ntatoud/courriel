import { RiArrowLeftLine } from "@remixicon/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Array as Arr } from "effect";
import { useState } from "react";
import type { ReactNode } from "react";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import type { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";
import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ReplyBar } from "#/modules/compose/reply-bar.tsx";
import { ConversationPreview } from "#/modules/mail/conversation-preview.tsx";
import { keepPlace, SCROLLER } from "#/modules/mail/keep-place.ts";
import { LabelBadge } from "#/modules/mail/label-badge.tsx";
import { lastSentOf } from "#/modules/mail/last-sent.ts";
import { knownConversations } from "#/modules/mail/mail-cache.ts";
import { conversationQuery } from "#/modules/mail/mail-queries.ts";
import { MessageCard } from "#/modules/mail/message-card.tsx";
import { NothingOpen } from "#/modules/mail/nothing-open.tsx";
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
  folder,
  isFetching,
}: {
  readonly conversation: Conversation;
  readonly folder: string;
  readonly isFetching: boolean;
}) => {
  const [opened, setOpened] = useState<Conversation | null>(null);

  useReadOnOpen(summaryOf(conversation));

  if (opened === null && !isFetching) {
    setOpened(conversation);
  }

  const { folders, subject } = conversation;
  const newest = lastSentOf(conversation);

  return (
    <article className="flex flex-col gap-4" ref={keepPlace}>
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="font-heading text-2xl font-semibold text-balance break-words">
          {subject || m.mail_no_subject()}
        </h1>
        {folders.map((id) => (
          <LabelBadge id={id} key={id} />
        ))}
      </header>
      <ol className="flex flex-col gap-3">
        {draftsThenNewest(conversation).map((message) => (
          <li
            data-arrived={hasArrivedSince(opened, message) || undefined}
            key={message.uid}
          >
            <MessageCard
              conversation={conversation}
              folder={folder}
              defaultOpen={
                message === newest || message.unread || message.draft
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
  senders: messages.flatMap(({ draft, from }) =>
    draft || from === null ? [] : [from]
  ),
  starred: messages.some(({ starred }) => starred),
  unread: messages.some(({ unread }) => unread),
});

const hasArrivedSince = (
  opened: Conversation | null,
  { uid }: ConversationMessage
) => opened !== null && !opened.messages.some((known) => known.uid === uid);

const draftsThenNewest = ({ messages }: Conversation) => {
  const newestFirst = Arr.reverse(messages);

  return [
    ...newestFirst.filter(({ draft }) => draft),
    ...newestFirst.filter(({ draft }) => !draft),
  ];
};

const Triage = ({
  conversation,
  hasFailed,
  listed,
}: {
  readonly conversation: Conversation | undefined;
  readonly hasFailed: boolean;
  readonly listed: ConversationSummary | undefined;
}) => {
  if (conversation === undefined) {
    if (hasFailed) {
      return null;
    }

    return listed === undefined ? (
      <div aria-hidden className="h-9 w-45" />
    ) : (
      <TriageBar conversations={[listed]} />
    );
  }

  return conversation.messages.length === 0 ? null : (
    <TriageBar conversations={[summaryOf(conversation)]} />
  );
};

const Floating = ({
  children,
  className = "",
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) => (
  <div
    className={`material-popup ring-foreground/5 dark:ring-foreground/10 rounded-4xl shadow-sm ring-1 empty:hidden md:p-0.5 ${className}`}
  >
    {children}
  </div>
);

export const ConversationPage = ({
  folder,
  id,
}: {
  readonly folder: string;
  readonly id: string;
}) => {
  const account = useAccount();
  const queryClient = useQueryClient();

  const {
    data: conversation,
    isError,
    isFetching,
  } = useQuery(conversationQuery(account, folder, id));

  const [listed] =
    conversation === undefined
      ? knownConversations(queryClient, account, [id])
      : [];

  const last = conversation && lastSentOf(conversation);

  return (
    <>
      <div className="window-drag pl-window-buttons-2 scroll-edge scroll-edge-fade-7 scroll-edge-overhang-4 absolute inset-x-0 top-0 z-10 flex h-14 items-center justify-between gap-1 pr-2 md:px-6">
        <Floating className="md:hidden">
          <Link
            aria-label={m.mail_back()}
            className={buttonVariants({ size: "icon", variant: "ghost" })}
            params={{ account, folder }}
            search
            to="/mail/u/$account/$folder"
          >
            <RiArrowLeftLine aria-hidden />
          </Link>
        </Floating>
        <Floating>
          <Triage
            conversation={conversation}
            hasFailed={isError}
            listed={listed}
          />
        </Floating>
        {last === undefined ? null : (
          <Floating>
            <ReplyBar folder={folder} message={last} />
          </Floating>
        )}
      </div>
      <div
        data-slot={SCROLLER}
        className="pb-safe-8 min-h-0 flex-1 scroll-pt-14 overflow-y-auto overscroll-contain px-4 pt-18 md:px-8"
        key={id}
      >
        <div className="mx-auto max-w-3xl">
          <QueryStates
            messages={{
              loadFailed: m.mail_message_failed,
              loading: m.mail_message_loading,
            }}
            options={conversationQuery(account, folder, id)}
            skeleton={
              listed === undefined ? (
                <ConversationSkeleton />
              ) : (
                <ConversationPreview summary={listed} />
              )
            }
          >
            {(loaded) =>
              loaded.messages.length === 0 ? (
                <NothingOpen />
              ) : (
                <Messages
                  conversation={loaded}
                  folder={folder}
                  isFetching={isFetching}
                />
              )
            }
          </QueryStates>
        </div>
      </div>
    </>
  );
};
