import {
  RiArrowRightSLine,
  RiBookOpenLine,
  RiFilter3Line,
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
import { SettingsLink } from "#/modules/settings/settings-link.tsx";

const GROUP_ICONS = {
  account: RiUserLine,
  agents: RiRobot2Line,
  appearance: RiPaletteLine,
  filters: RiFilter3Line,
  notifications: RiNotification3Line,
  reading: RiBookOpenLine,
  shortcuts: RiKeyboardLine,
  writing: RiQuillPenLine,
} as const satisfies Record<SettingsGroupId, typeof RiUserLine>;

export const SettingsNav = ({
  open,
}: {
  readonly open: SettingsGroupId | null;
}) => (
  <nav aria-label={m.settings_groups()}>
    <SidebarMenu>
      {shownGroups().map((id) => {
        const Icon = GROUP_ICONS[id];

        return (
          <SidebarMenuItem key={id}>
            <SidebarMenuButton
              render={
                <SettingsLink
                  aria-current={id === open ? "page" : undefined}
                  data-group={id}
                  isInside
                  place={id}
                >
                  <Icon aria-hidden />
                  {GROUP_TITLES[id]()}
                  <RiArrowRightSLine
                    aria-hidden
                    className="text-muted-foreground ml-auto md:hidden"
                  />
                </SettingsLink>
              }
            />
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  </nav>
);
