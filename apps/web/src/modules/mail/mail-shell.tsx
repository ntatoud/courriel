import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { Account } from "#/modules/accounts/account.ts";
import { ListColumn } from "#/modules/mail/list-column.tsx";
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
import { useGrouped } from "#/modules/preferences/use-grouped.ts";

const useIsRefused = (account: string, folder: string, query: string) => {
  const grouped = useGrouped();
  const folders = useQuery(foldersQuery(account));

  const list = useInfiniteQuery(
    conversationsQuery(account, folder, query, grouped)
  );

  return isRefused(folders.error) || isRefused(list.error);
};

/**
 * Folders, list and conversation side by side; the folders slide in on a narrower screen, and a phone shows the list
 * or the conversation, the list staying mounted so that going back finds it as it was.
 */
export const MailShell = ({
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
        <ListColumn folder={folder} isReading={isReading} search={search} />
        <main
          className={`min-w-0 flex-1 flex-col md:flex ${isReading ? "flex" : "hidden"}`}
        >
          {children}
        </main>
      </TriageProvider>
    </MailFrame>
  );
};
