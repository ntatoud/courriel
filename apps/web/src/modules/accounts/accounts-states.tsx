import { useQuery } from "@tanstack/react-query";
import type { ReactElement } from "react";

import { m } from "@courriel/i18n/messages";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";
import { QueryStates } from "#/modules/app/query-states.tsx";
import { ConversationListSkeleton } from "#/modules/mail/conversation-list-skeleton.tsx";

type Accounts = Awaited<
  ReturnType<ReturnType<typeof accountsQuery>["queryFn"]>
>;

/** A page of the mail, once the connected accounts are known. */
export const AccountsStates = ({
  children,
}: {
  readonly children: (accounts: Accounts) => ReactElement;
}) => {
  const { data: accounts } = useQuery(accountsQuery());

  return (
    <div
      className={
        accounts === undefined ? "window-drag pt-title-bar" : "contents"
      }
    >
      <QueryStates
        messages={{
          loadFailed: m.mail_account_failed,
          loading: m.mail_account_loading,
        }}
        options={accountsQuery()}
        skeleton={<ConversationListSkeleton />}
      >
        {children}
      </QueryStates>
    </div>
  );
};
