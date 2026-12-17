import { m } from "@courriel/i18n/messages";

/** The groups of the settings page, in order. */
export const SETTINGS_GROUPS = [
  "account",
  "appearance",
  "reading",
  "writing",
  "notifications",
  "shortcuts",
] as const;

export type SettingsGroupId = (typeof SETTINGS_GROUPS)[number];

export const GROUP_TITLES = {
  account: m.settings_group_account,
  appearance: m.settings_group_appearance,
  notifications: m.settings_group_notifications,
  reading: m.settings_group_reading,
  shortcuts: m.settings_group_shortcuts,
  writing: m.settings_group_writing,
} as const satisfies Record<SettingsGroupId, () => string>;
