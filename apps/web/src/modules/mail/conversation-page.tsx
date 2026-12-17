import { RiArrowLeftLine } from "@remixicon/react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Array as Arr } from "effect";
import { useState } from "react";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";
import { Skeleton } from "@courriel/ui/skeleton";

import { useAccount } from "#/modules/accounts/account-context.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ReplyBar } from "#/modules/compose/reply-bar.tsx";
import { keepPlace, SCROLLER } from "#/modules/mail/keep-place.ts";
import { LabelBadge } from "#/modules/mail/label-badge.tsx";
import { lastSentOf } from "#/modules/mail/last-sent.ts";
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
        <h1 className="font-heading text-xl font-semibold text-balance break-words">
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
}: {
  readonly conversation: Conversation | undefined;
}) => {
  if (conversation === undefined) {
    return <Skeleton aria-hidden="true" className="h-8 w-44" />;
  }

  return conversation.messages.length === 0 ? null : (
    <TriageBar conversations={[summaryOf(conversation)]} />
  );
};

export const ConversationPage = ({
  folder,
  id,
}: {
  readonly folder: string;
  readonly id: string;
}) => {
  const account = useAccount();

  const { data: conversation, isFetching } = useQuery(
    conversationQuery(account, folder, id)
  );

  const last = conversation && lastSentOf(conversation);

  return (
    <>
      <div className="window-drag pl-window-buttons-2 flex h-14 shrink-0 items-center justify-between gap-1 border-b pr-2 md:px-6">
        <Link
          aria-label={m.mail_back()}
          className={`${buttonVariants({ size: "icon", variant: "ghost" })} md:hidden`}
          params={{ account, folder }}
          search
          to="/mail/u/$account/$folder"
        >
          <RiArrowLeftLine aria-hidden />
        </Link>
        <Triage conversation={conversation} />
        {last === undefined ? null : (
          <ReplyBar folder={folder} message={last} />
        )}
      </div>
      <div
        data-slot={SCROLLER}
        className="pb-safe-8 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-6 md:px-8"
        key={id}
      >
        <div className="mx-auto max-w-3xl">
          <QueryStates
            messages={{
              loadFailed: m.mail_message_failed,
              loading: m.mail_message_loading,
            }}
            options={conversationQuery(account, folder, id)}
            skeleton={<ConversationSkeleton />}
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
