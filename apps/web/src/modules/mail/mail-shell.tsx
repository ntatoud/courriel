import { useHotkey } from "@tanstack/react-hotkeys";
import { useState } from "react";
import type { ReactNode } from "react";

import { usePreference } from "@courriel/ui/preferences";
import { SidebarProvider } from "@courriel/ui/sidebar";

import { ComposeButton } from "#/modules/compose/compose-button.tsx";
import { RestoreDraft } from "#/modules/compose/restore-draft.tsx";
import { ConversationList } from "#/modules/mail/conversation-list.tsx";
import { FoldersButton } from "#/modules/mail/folders-button.tsx";
import { gmailQueryOf } from "#/modules/mail/mail-search.ts";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MailShortcuts } from "#/modules/mail/mail-shortcuts.tsx";
import { MailSidebar } from "#/modules/mail/mail-sidebar.tsx";
import { ShortcutsDialog } from "#/modules/mail/shortcuts-dialog.tsx";
import { TriageProvider } from "#/modules/mail/triage-provider.tsx";
import { MailWatch } from "#/modules/notifications/mail-watch.tsx";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

/**
 * Folders, list and conversation side by side; the folders slide in on a narrower screen, and a phone shows the list
 * or the conversation, the list staying mounted so that going back finds it as it was.
 */
export const MailShell = ({
  children,
  email,
  folder,
  openId,
  search,
}: {
  readonly children: ReactNode;
  readonly email: string;
  readonly folder: string;
  readonly openId: string | null;
  readonly search: typeof MailSearch.Type;
}) => {
  const { sidebar } = usePreferences();
  const { value } = usePreference(sidebar);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const isReading = openId !== null;

  const openHelp = () => {
    setIsHelpOpen(true);
  };

  useHotkey(appHotkeys["mail.help"], openHelp);

  return (
    <div className="pt-safe flex h-dvh flex-col overflow-hidden">
      <SidebarProvider
        className="min-h-0 flex-1"
        onOpenChange={(isExpanded) => {
          sidebar.set(isExpanded ? "expanded" : "collapsed");
        }}
        open={value === "expanded"}
      >
        <MailSidebar email={email} folder={folder} onHelp={openHelp} />
        <ShortcutsDialog isOpen={isHelpOpen} onOpenChange={setIsHelpOpen} />
        <MailWatch email={email} />
        <RestoreDraft email={email} />
        <TriageProvider
          folder={folder}
          openId={openId}
          query={gmailQueryOf(search)}
        >
          <MailShortcuts openId={openId} />
          <section
            className={`md:w-list relative w-full min-w-0 shrink-0 flex-col border-r md:flex xl:w-96 ${isReading ? "hidden" : "flex"}`}
          >
            <OfflineBanner />
            <ConversationList
              email={email}
              folder={folder}
              search={search}
              menu={<FoldersButton />}
            />
            <ComposeButton className="bottom-safe-4 absolute right-4 z-20 h-12 rounded-full px-5 shadow-lg lg:hidden" />
          </section>
          <main
            className={`min-w-0 flex-1 flex-col md:flex ${isReading ? "flex" : "hidden"}`}
          >
            {children}
          </main>
        </TriageProvider>
      </SidebarProvider>
    </div>
  );
};
