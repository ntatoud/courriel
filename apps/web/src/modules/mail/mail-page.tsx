import type { ReactNode } from "react";

import { AccountGate } from "#/modules/accounts/account-gate.tsx";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MailShell } from "#/modules/mail/mail-shell.tsx";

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
  <AccountGate account={account}>
    {(accounts) => (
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
    )}
  </AccountGate>
);
