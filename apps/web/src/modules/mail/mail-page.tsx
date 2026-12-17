import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { m } from "@courriel/i18n/messages";

import { api } from "#/lib/api.ts";
import { AppLayout } from "#/modules/app/app-layout.tsx";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ConnectAccount } from "#/modules/mail/connect-account.tsx";
import { ConversationListSkeleton } from "#/modules/mail/conversation-list-skeleton.tsx";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MailShell } from "#/modules/mail/mail-shell.tsx";

const accountQuery = () =>
  api.mail.account.queryOptions({ staleTime: Infinity });

export const MailPage = ({
  children,
  folder,
  openId,
  search,
}: {
  readonly children: ReactNode;
  readonly folder: string;
  readonly openId: string | null;
  readonly search: typeof MailSearch.Type;
}) => {
  const { data: account } = useQuery(accountQuery());

  return (
    <div
      className={
        account === undefined ? "window-drag pt-title-bar" : "contents"
      }
    >
      <QueryStates
        messages={{
          loadFailed: m.mail_account_failed,
          loading: m.mail_account_loading,
        }}
        options={accountQuery()}
        skeleton={<ConversationListSkeleton />}
      >
        {({ email }) =>
          email === null ? (
            <AppLayout>
              <ConnectAccount />
            </AppLayout>
          ) : (
            <MailShell
              email={email}
              folder={folder}
              openId={openId}
              search={search}
            >
              {children}
            </MailShell>
          )
        }
      </QueryStates>
    </div>
  );
};
