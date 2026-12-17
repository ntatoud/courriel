import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { AccountGate } from "#/modules/accounts/account-gate.tsx";
import type { Account } from "#/modules/accounts/account.ts";
import { MailFrame } from "#/modules/mail/mail-frame.tsx";
import {
  foldersQuery,
  isRefused,
  subscriptionsQuery,
} from "#/modules/mail/mail-queries.ts";
import { SubscriptionsPanel } from "#/modules/subscriptions/subscriptions-panel.tsx";

const Frame = ({
  account,
  accounts,
  children,
}: {
  readonly account: string;
  readonly accounts: readonly Account[];
  readonly children: ReactNode;
}) => {
  const folders = useQuery(foldersQuery(account));
  const subscriptions = useQuery(subscriptionsQuery(account));

  return (
    <MailFrame
      accounts={accounts}
      email={account}
      folder={null}
      isLocked={isRefused(folders.error) || isRefused(subscriptions.error)}
    >
      {children}
    </MailFrame>
  );
};

export const SubscriptionsPage = ({
  account,
}: {
  readonly account: string;
}) => (
  <AccountGate account={account}>
    {(accounts) => (
      <Frame account={account} accounts={accounts} key={account}>
        <SubscriptionsPanel />
      </Frame>
    )}
  </AccountGate>
);
