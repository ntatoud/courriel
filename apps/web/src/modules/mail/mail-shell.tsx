import { useHotkey } from "@tanstack/react-hotkeys";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { usePreference } from "@courriel/ui/preferences";
import { SidebarProvider } from "@courriel/ui/sidebar";

import { AccountContext } from "#/modules/accounts/account-context.ts";
import { AccountRefused } from "#/modules/accounts/account-refused.tsx";
import { AccountShortcuts } from "#/modules/accounts/account-shortcuts.tsx";
import type { Account } from "#/modules/accounts/account.ts";
import { keepLastAccount } from "#/modules/accounts/last-account.ts";
import { RestoreDraft } from "#/modules/compose/restore-draft.tsx";
import { FoldersButton } from "#/modules/mail/folders-button.tsx";
import { ListColumn } from "#/modules/mail/list-column.tsx";
import {
  conversationsQuery,
  foldersQuery,
  isRefused,
} from "#/modules/mail/mail-queries.ts";
import { gmailQueryOf } from "#/modules/mail/mail-search.ts";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MailShortcuts } from "#/modules/mail/mail-shortcuts.tsx";
import { MailSidebar } from "#/modules/mail/mail-sidebar.tsx";
import { ShortcutsDialog } from "#/modules/mail/shortcuts-dialog.tsx";
import { TriageProvider } from "#/modules/mail/triage-provider.tsx";
import { usePanelWidth } from "#/modules/preferences/panel-width.ts";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { useGrouped } from "#/modules/preferences/use-grouped.ts";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

const useIsRefused = (account: string, folder: string, query: string) => {
  const grouped = useGrouped();
  const folders = useQuery(foldersQuery(account, grouped));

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
  const { sidebar } = usePreferences();
  const { value } = usePreference(sidebar);
  const sidebarSize = usePanelWidth("sidebar");
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const isReading = openId !== null;
  const gmailQuery = gmailQueryOf(search);
  const isLocked = useIsRefused(email, folder, gmailQuery);

  useEffect(() => {
    keepLastAccount(email);
  }, [email]);

  const openHelp = () => {
    setIsHelpOpen(true);
  };

  useHotkey(appHotkeys["mail.help"], openHelp);

  return (
    <AccountContext value={email}>
      <div className="pt-safe flex h-dvh flex-col overflow-hidden">
        <SidebarProvider
          className="min-h-0 flex-1"
          onOpenChange={(isExpanded) => {
            sidebar.set(isExpanded ? "expanded" : "collapsed");
          }}
          open={value === "expanded"}
          size={sidebarSize}
        >
          <MailSidebar folder={folder} onHelp={openHelp} />
          <ShortcutsDialog isOpen={isHelpOpen} onOpenChange={setIsHelpOpen} />
          <AccountShortcuts accounts={accounts} />
          <RestoreDraft email={email} />
          {isLocked ? (
            <main className="flex min-w-0 flex-1 flex-col">
              <div
                className={`window-drag pl-window-buttons-2 flex h-14 shrink-0 items-center pr-2 ${value === "collapsed" ? "lg:border-b" : ""}`}
              >
                <FoldersButton />
              </div>
              <AccountRefused />
            </main>
          ) : (
            <TriageProvider folder={folder} openId={openId} query={gmailQuery}>
              <MailShortcuts openId={openId} />
              <ListColumn
                folder={folder}
                isReading={isReading}
                search={search}
              />
              <main
                className={`min-w-0 flex-1 flex-col md:flex ${isReading ? "flex" : "hidden"}`}
              >
                {children}
              </main>
            </TriageProvider>
          )}
        </SidebarProvider>
      </div>
    </AccountContext>
  );
};
