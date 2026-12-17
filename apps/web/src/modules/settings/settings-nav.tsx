import {
  RiBookOpenLine,
  RiKeyboardLine,
  RiNotification3Line,
  RiPaletteLine,
  RiQuillPenLine,
  RiRobot2Line,
  RiUserLine,
} from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@courriel/ui/sidebar";

import {
  GROUP_TITLES,
  shownGroups,
} from "#/modules/settings/settings-groups.ts";
import type { SettingsGroupId } from "#/modules/settings/settings-groups.ts";
import { useGroupInView } from "#/modules/settings/use-group-in-view.ts";

const GROUP_ICONS = {
  account: RiUserLine,
  agents: RiRobot2Line,
  appearance: RiPaletteLine,
  notifications: RiNotification3Line,
  reading: RiBookOpenLine,
  shortcuts: RiKeyboardLine,
  writing: RiQuillPenLine,
} as const satisfies Record<SettingsGroupId, typeof RiUserLine>;

/** Plain links, not the router's: the browser then moves the focus to the group too, and the router marks no link as the page. */
export const SettingsNav = () => {
  const inView = useGroupInView();

  return (
    <nav aria-label={m.settings_groups()}>
      <SidebarMenu>
        {shownGroups().map((id) => {
          const Icon = GROUP_ICONS[id];

          return (
            <SidebarMenuItem key={id}>
              <SidebarMenuButton
                aria-current={id === inView ? "true" : undefined}
                render={
                  <a href={`#${id}`}>
                    <Icon aria-hidden />
                    {GROUP_TITLES[id]()}
                  </a>
                }
              />
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </nav>
  );
};
