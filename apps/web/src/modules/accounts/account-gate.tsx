import type { ReactElement } from "react";

import type { Account } from "#/modules/accounts/account.ts";
import { AccountsStates } from "#/modules/accounts/accounts-states.tsx";
import { ToMailbox } from "#/modules/accounts/to-mailbox.tsx";
import { MailWatch } from "#/modules/notifications/mail-watch.tsx";

/** A page of the mail of `account`, which leads to another mailbox when that account is not connected. */
export const AccountGate = ({
  account,
  children,
}: {
  readonly account: string;
  readonly children: (accounts: readonly Account[]) => ReactElement;
}) => (
  <AccountsStates>
    {(accounts) =>
      accounts.some(({ email }) => email === account) ? (
        <>
          <MailWatch accounts={accounts} shown={account} />
          {children(accounts)}
        </>
      ) : (
        <ToMailbox accounts={accounts} folder="inbox" />
      )
    }
  </AccountsStates>
);
