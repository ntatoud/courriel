import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { m } from "@courriel/i18n/messages";
import { ResizeHandle } from "@courriel/ui/resize-handle";

import { AccountGate } from "#/modules/accounts/account-gate.tsx";
import type { Account } from "#/modules/accounts/account.ts";
import { ComposeButton } from "#/modules/compose/compose-button.tsx";
import { ConversationList } from "#/modules/mail/conversation-list.tsx";
import { MailFrame } from "#/modules/mail/mail-frame.tsx";
import {
  conversationsQuery,
  foldersQuery,
  isRefused,
} from "#/modules/mail/mail-queries.ts";
import { gmailQueryOf } from "#/modules/mail/mail-search.ts";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MailShortcuts } from "#/modules/mail/mail-shortcuts.tsx";
import { TriageProvider } from "#/modules/mail/triage-provider.tsx";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { usePanelWidth } from "#/modules/preferences/panel-width.ts";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";

const useIsRefused = (account: string, folder: string, query: string) => {
  const grouped = useGrouped();
  const folders = useQuery(foldersQuery(account));

  const list = useInfiniteQuery(
    conversationsQuery(account, folder, query, grouped)
  );

  return isRefused(folders.error) || isRefused(list.error);
};

const MailShell = ({
  accounts,
  children,
  email,
  folder,
  openId,
  search,
}: {
  readonly accounts: readonly Account[];
  readonly children: ReactNode;
  readonly email: string;
  readonly folder: string;
  readonly openId: string | null;
  readonly search: typeof MailSearch.Type;
}) => {
  const listSize = usePanelWidth("list");
  const isReading = openId !== null;
  const gmailQuery = gmailQueryOf(search);

  return (
    <MailFrame
      accounts={accounts}
      email={email}
      folder={folder}
      isLocked={useIsRefused(email, folder, gmailQuery)}
    >
      <TriageProvider folder={folder} openId={openId} query={gmailQuery}>
        <MailShortcuts openId={openId} />
        <section
          className={`md:w-list relative w-full shrink-0 flex-col border-r max-md:min-w-0 md:flex md:max-w-2/5 ${isReading ? "hidden" : "flex"}`}
        >
          <OfflineBanner />
          <ConversationList folder={folder} search={search} />
          <ComposeButton className="bottom-safe-4 absolute right-4 z-20 h-12 rounded-full px-5 shadow-lg lg:hidden" />
          <ResizeHandle
            {...listSize}
            className="max-md:hidden"
            label={m.mail_list_resize()}
          />
        </section>
        <main
          className={`min-w-0 flex-1 flex-col md:flex ${isReading ? "flex" : "hidden"}`}
        >
          {children}
        </main>
      </TriageProvider>
    </MailFrame>
  );
};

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
