import { m } from "@courriel/i18n/messages";

import { api } from "#/lib/api.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ConnectAccount } from "#/modules/mail/connect-account.tsx";
import { MessageListSkeleton } from "#/modules/mail/message-list-skeleton.tsx";
import { MessageList } from "#/modules/mail/message-list.tsx";

export const MailPage = ({ page }: { readonly page: number }) => (
  <QueryStates
    messages={{
      loadFailed: m.mail_account_failed,
      loading: m.mail_account_loading,
    }}
    options={api.mail.account.queryOptions()}
    skeleton={<MessageListSkeleton />}
  >
    {({ email }) =>
      email === null ? <ConnectAccount /> : <MessageList page={page} />
    }
  </QueryStates>
);
