import { useHotkey } from "@tanstack/react-hotkeys";

import { m } from "@courriel/i18n/messages";
import { Sidebar, useSidebar } from "@courriel/ui/sidebar";

import { FolderNav } from "#/modules/mail/folder-nav.tsx";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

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

  useHotkey(appHotkeys["mail.sidebar"], toggleSidebar, { requireReset: true });

  return (
    <Sidebar title={m.mail_folders()}>
      <FolderNav email={email} folder={folder} onHelp={onHelp} />
    </Sidebar>
  );
};
