import { useHotkey } from "@tanstack/react-hotkeys";

import { m } from "@courriel/i18n/messages";
import { Sidebar, useSidebar } from "@courriel/ui/sidebar";

import { FolderNav } from "#/modules/mail/folder-nav.tsx";

export const MailSidebar = ({
  email,
  folder,
  onHelp,
}: {
  readonly email: string;
  readonly folder: string;
  readonly onHelp: () => void;
}) => {
  const { toggleSidebar } = useSidebar();

  useHotkey("Mod+B", toggleSidebar, {
    meta: { group: m.mail_shortcuts_move(), name: m.mail_sidebar_toggle() },
    requireReset: true,
  });

  return (
    <Sidebar title={m.mail_folders()}>
      <FolderNav email={email} folder={folder} onHelp={onHelp} />
    </Sidebar>
  );
};
