import { Link } from "@tanstack/react-router";

import type { Folder } from "@courriel/contracts/mail/folder";
import {
  SidebarMenuBadge,
  SidebarMenuButton,
  useSidebar,
} from "@courriel/ui/sidebar";

import { folderCount } from "#/modules/mail/folder-count.ts";
import { folderIcon, folderName } from "#/modules/mail/folder-look.tsx";
import { UnreadDot } from "#/modules/mail/unread-dot.tsx";

const NESTED = ["pl-3", "pl-7", "pl-11"] as const;

export const FolderLink = ({ folder }: { readonly folder: Folder }) => {
  const { setOpenMobile, state } = useSidebar();
  const name = folderName(folder.id);
  const path = name.split("/");
  const depth = Math.min(path.length, NESTED.length) - 1;
  const { count, isUnread, said } = folderCount(folder);

  const words = (
    <>
      <span
        className={`min-w-0 flex-1 truncate ${count > 0 ? "text-sidebar-foreground font-medium" : ""}`}
        title={name}
      >
        {path.at(-1)}
      </span>
      {count === 0 ? null : (
        <SidebarMenuBadge>
          <span aria-hidden>{count}</span>
          <span className="sr-only">{said}</span>
        </SidebarMenuBadge>
      )}
    </>
  );

  return (
    <SidebarMenuButton
      className={NESTED[depth]}
      onClick={() => {
        setOpenMobile(false);
      }}
      render={<Link params={{ folder: folder.id }} to="/mail/$folder" />}
      tooltip={
        folder.role === null ? undefined : (
          <>
            {name}{" "}
            {count === 0 ? null : <span className="opacity-70">{said}</span>}
          </>
        )
      }
    >
      {folderIcon(folder.id)}
      {state === "expanded" ? words : null}
      {state === "collapsed" && isUnread ? <UnreadDot /> : null}
    </SidebarMenuButton>
  );
};
