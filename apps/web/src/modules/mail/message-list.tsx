import { RiInboxLine, RiRefreshLine } from "@remixicon/react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { ListCard } from "@courriel/ui/list-card";

import { api } from "#/lib/api.ts";
import { EmptyState } from "#/modules/app/empty-state.tsx";
import { PageHeader } from "#/modules/app/page-header.tsx";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { MessageListSkeleton } from "#/modules/mail/message-list-skeleton.tsx";
import { MessagePages } from "#/modules/mail/message-pages.tsx";
import { MessageRow } from "#/modules/mail/message-row.tsx";
import { retryRead } from "#/modules/mail/retry-read.ts";

export const MessageList = ({ page }: { readonly page: number }) => {
  const queryClient = useQueryClient();
  const queryKey = api.mail.messages.key();
  const refreshing = useIsFetching({ queryKey }) > 0;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        action={
          <Button
            aria-label={m.mail_refresh()}
            disabled={refreshing}
            focusableWhenDisabled
            onClick={async () => {
              await queryClient.invalidateQueries({ queryKey });
            }}
            size="icon"
            variant="outline"
          >
            <RiRefreshLine aria-hidden />
          </Button>
        }
        title={m.mail_title()}
      />
      <QueryStates
        messages={{
          loadFailed: m.mail_load_failed,
          loading: m.mail_loading,
          refreshFailed: m.mail_refresh_failed,
        }}
        options={api.mail.messages.queryOptions({
          input: { query: { page } },
          retry: retryRead,
        })}
        skeleton={<MessageListSkeleton />}
      >
        {({ messages, total }) =>
          messages.length === 0 ? (
            <EmptyState
              description={m.mail_empty_description()}
              icon={<RiInboxLine aria-hidden />}
              title={m.mail_empty_title()}
            />
          ) : (
            <>
              <ListCard>
                {messages.map((message) => (
                  <MessageRow key={message.uid} message={message} page={page} />
                ))}
              </ListCard>
              <MessagePages page={page} total={total} />
            </>
          )
        }
      </QueryStates>
    </div>
  );
};
