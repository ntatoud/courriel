import { RiAddLine, RiPriceTag3Line } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import type { Folder } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@courriel/ui/menu";
import { SidebarMenuButton } from "@courriel/ui/sidebar";

import { folderCount } from "#/modules/mail/folder-count.ts";
import { folderIcon } from "#/modules/mail/folder-look.tsx";
import { UnreadDot } from "#/modules/mail/unread-dot.tsx";

/** The labels when the sidebar is collapsed: they share one icon, so a column of them would tell none apart. */
export const LabelsMenu = ({
  folder,
  labels,
  onNew,
}: {
  readonly folder: string;
  readonly labels: readonly Folder[];
  readonly onNew: () => void;
}) => {
  const isUnread = labels.some((label) => folderCount(label).isUnread);

  return (
    <Menu>
      <SidebarMenuButton
        aria-current={labels.some(({ id }) => id === folder) || undefined}
        render={<MenuTrigger />}
        tooltip={
          <>
            {m.mail_labels()}{" "}
            {isUnread ? (
              <span className="opacity-70">{m.mail_unread()}</span>
            ) : null}
          </>
        }
      >
        <RiPriceTag3Line aria-hidden />
        {isUnread ? <UnreadDot /> : null}
      </SidebarMenuButton>
      <MenuContent align="start" side="right">
        {labels.map((label) => {
          const { count, said } = folderCount(label);

          return (
            <MenuItem
              className="data-[status=active]:bg-accent max-w-80"
              key={label.id}
              render={<Link params={{ folder: label.id }} to="/mail/$folder" />}
            >
              {folderIcon(label.id)}
              <span className="min-w-0 flex-1 truncate">{label.name}</span>
              {count === 0 ? null : (
                <span className="text-xs tabular-nums">
                  <span aria-hidden>{count}</span>
                  <span className="sr-only">{said}</span>
                </span>
              )}
            </MenuItem>
          );
        })}
        {labels.length === 0 ? null : <MenuSeparator />}
        <MenuItem onSelect={onNew}>
          <RiAddLine aria-hidden />
          {m.mail_label_new()}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};
