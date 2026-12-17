import type { Folder } from "@courriel/contracts/mail/folder";
import { SidebarMenuBadge } from "@courriel/ui/sidebar";

import { folderCount } from "#/modules/mail/folder-count.ts";

export const FolderBadge = ({ folder }: { readonly folder: Folder }) => {
  const { count, said } = folderCount(folder);

  return count === 0 ? null : (
    <SidebarMenuBadge>
      <span aria-hidden>{count}</span>
      <span className="sr-only">{said}</span>
    </SidebarMenuBadge>
  );
};
