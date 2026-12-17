import { m } from "@courriel/i18n/messages";

import { isDesktop } from "#/modules/desktop/is-desktop.ts";

/** The groups of the settings, in order. */
export const SETTINGS_GROUPS = [
  "account",
  "appearance",
  "reading",
  "writing",
  "filters",
  "notifications",
  "agents",
  "shortcuts",
] as const;

export type SettingsGroupId = (typeof SETTINGS_GROUPS)[number];

/** Those this app has: agents come in through the desktop app alone. */
export const shownGroups = () =>
  SETTINGS_GROUPS.filter((id) => id !== "agents" || isDesktop());

export const GROUP_TITLES = {
  account: m.settings_group_account,
  agents: m.settings_group_agents,
  appearance: m.settings_group_appearance,
  filters: m.settings_group_filters,
  notifications: m.settings_group_notifications,
  reading: m.settings_group_reading,
  shortcuts: m.settings_group_shortcuts,
  writing: m.settings_group_writing,
} as const satisfies Record<SettingsGroupId, () => string>;
