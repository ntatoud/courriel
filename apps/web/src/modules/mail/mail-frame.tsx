import { useHotkey } from "@tanstack/react-hotkeys";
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
import { GoToShortcuts } from "#/modules/mail/go-to-shortcuts.tsx";
import { MailSidebar } from "#/modules/mail/mail-sidebar.tsx";
import { ShortcutsDialog } from "#/modules/mail/shortcuts-dialog.tsx";
import { usePanelWidth } from "#/modules/preferences/panel-width.ts";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

/** What every page of the mail of `email` stands in: the folders beside it, and the way to connect again when Google refuses the account. */
export const MailFrame = ({
  accounts,
  children,
  email,
  folder,
  isLocked,
}: {
  readonly accounts: readonly Account[];
  readonly children: ReactNode;
  readonly email: string;
  /** `null` on a page that shows no folder. */
  readonly folder: string | null;
  readonly isLocked: boolean;
}) => {
  const { sidebar } = usePreferences();
  const { value } = usePreference(sidebar);
  const sidebarSize = usePanelWidth("sidebar");
  const [isHelpOpen, setIsHelpOpen] = useState(false);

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
            <>
              {children}
              <GoToShortcuts />
            </>
          )}
        </SidebarProvider>
      </div>
    </AccountContext>
  );
};
