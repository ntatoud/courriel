import { RiMenuLine } from "@remixicon/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useState } from "react";
import type { ReactNode } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@courriel/ui/sheet";

import { ComposeButton } from "#/modules/compose/compose-button.tsx";
import { RestoreDraft } from "#/modules/compose/restore-draft.tsx";
import { ConversationList } from "#/modules/mail/conversation-list.tsx";
import { FolderNav } from "#/modules/mail/folder-nav.tsx";
import { gmailQueryOf } from "#/modules/mail/mail-search.ts";
import type { MailSearch } from "#/modules/mail/mail-search.ts";
import { MailShortcuts } from "#/modules/mail/mail-shortcuts.tsx";
import { ShortcutsDialog } from "#/modules/mail/shortcuts-dialog.tsx";
import { TriageProvider } from "#/modules/mail/triage-provider.tsx";
import { MailWatch } from "#/modules/notifications/mail-watch.tsx";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";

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
  const [isOpen, setIsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const isReading = openId !== null;

  const openHelp = () => {
    setIsHelpOpen(true);
  };

  useHotkey("?", openHelp);

  return (
    <div className="pt-safe flex h-dvh flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1">
        <aside className="bg-muted/40 hidden w-60 shrink-0 border-r lg:flex lg:flex-col">
          <FolderNav email={email} folder={folder} onHelp={openHelp} />
        </aside>
        <Sheet onOpenChange={setIsOpen} open={isOpen} side="left">
          <SheetContent className="gap-0">
            <SheetTitle className="sr-only">{m.mail_folders()}</SheetTitle>
            <FolderNav
              email={email}
              folder={folder}
              onHelp={openHelp}
              onNavigate={() => {
                setIsOpen(false);
              }}
            />
          </SheetContent>
        </Sheet>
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
            className={`relative w-full min-w-0 shrink-0 flex-col border-r md:flex md:w-80 xl:w-96 ${isReading ? "hidden" : "flex"}`}
          >
            <OfflineBanner />
            <ConversationList
              email={email}
              folder={folder}
              search={search}
              menu={
                <Button
                  aria-label={m.mail_folders_open()}
                  className="lg:hidden"
                  onClick={() => {
                    setIsOpen(true);
                  }}
                  size="icon"
                  variant="ghost"
                >
                  <RiMenuLine aria-hidden />
                </Button>
              }
            />
            <ComposeButton className="bottom-safe-4 absolute right-4 z-20 h-12 rounded-full px-5 shadow-lg lg:hidden" />
          </section>
          <main
            className={`min-w-0 flex-1 flex-col md:flex ${isReading ? "flex" : "hidden"}`}
          >
            {children}
          </main>
        </TriageProvider>
      </div>
    </div>
  );
};
