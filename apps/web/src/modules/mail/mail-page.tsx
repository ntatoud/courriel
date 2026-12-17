import type { ReactNode } from "react";

import { AccountsStates } from "#/modules/accounts/accounts-states.tsx";
import { ToMailbox } from "#/modules/accounts/to-mailbox.tsx";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MailShell } from "#/modules/mail/mail-shell.tsx";
import { MailWatch } from "#/modules/notifications/mail-watch.tsx";

export const MailPage = ({
  account,
  children,
  folder,
  openId,
  search,
}: {
  readonly account: string;
  readonly children: ReactNode;
  readonly folder: string;
  readonly openId: string | null;
  readonly search: typeof MailSearch.Type;
}) => (
  <AccountsStates>
    {(accounts) =>
      accounts.some(({ email }) => email === account) ? (
        <>
          <MailWatch accounts={accounts} shown={account} />
          <MailShell
            accounts={accounts}
            email={account}
            folder={folder}
            key={account}
            openId={openId}
            search={search}
          >
            {children}
          </MailShell>
        </>
      ) : (
        <ToMailbox accounts={accounts} folder="inbox" />
      )
    }
  </AccountsStates>
);
