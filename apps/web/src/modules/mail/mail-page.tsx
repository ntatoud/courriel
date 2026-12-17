import type { ReactNode } from "react";

import { m } from "@courriel/i18n/messages";

import { api } from "#/lib/api.ts";
import { AppLayout } from "#/modules/app/app-layout.tsx";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ConnectAccount } from "#/modules/mail/connect-account.tsx";
import { ConversationListSkeleton } from "#/modules/mail/conversation-list-skeleton.tsx";
import { MailShell } from "#/modules/mail/mail-shell.tsx";

export const MailPage = ({
  children,
  folder,
  isReading,
}: {
  readonly children: ReactNode;
  readonly folder: string;
  readonly isReading: boolean;
}) => (
  <QueryStates
    messages={{
      loadFailed: m.mail_account_failed,
      loading: m.mail_account_loading,
    }}
    options={api.mail.account.queryOptions({ staleTime: Infinity })}
    skeleton={<ConversationListSkeleton />}
  >
    {({ email }) =>
      email === null ? (
        <AppLayout>
          <ConnectAccount />
        </AppLayout>
      ) : (
        <MailShell email={email} folder={folder} isReading={isReading}>
          {children}
        </MailShell>
      )
    }
  </QueryStates>
);
