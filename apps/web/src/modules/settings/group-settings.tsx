import type { ComponentType } from "react";

import { m } from "@courriel/i18n/messages";

import { AgentsSetting } from "#/modules/desktop/agents-setting.tsx";
import { NotificationsSetting } from "#/modules/notifications/notifications-setting.tsx";
import { ColorSchemeSwitcher } from "#/modules/preferences/color-scheme-switcher.tsx";
import { LanguageSwitcher } from "#/modules/preferences/language-switcher.tsx";
import { PreferenceSwitch } from "#/modules/preferences/preference-switch.tsx";
import { ToastPositionPicker } from "#/modules/preferences/toast-position-picker.tsx";
import { AccountsSetting } from "#/modules/settings/accounts-setting.tsx";
import { CategoriesSetting } from "#/modules/settings/categories-setting.tsx";
import { LookSettings } from "#/modules/settings/look-settings.tsx";
import type { SettingsGroupId } from "#/modules/settings/settings-groups.ts";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";
import { SignatureSetting } from "#/modules/settings/signature-setting.tsx";
import { ShortcutsList } from "#/modules/shortcuts/shortcuts-list.tsx";

const Appearance = () => (
  <>
    <SettingsRow
      description={m.language_description()}
      label={m.language_label()}
    >
      <LanguageSwitcher />
    </SettingsRow>
    <SettingsRow
      description={m.color_scheme_description()}
      label={m.color_scheme_label()}
    >
      <ColorSchemeSwitcher />
    </SettingsRow>
    <LookSettings />
  </>
);

const Reading = () => (
  <>
    <SettingsRow description={m.images_description()} label={m.images_label()}>
      <PreferenceSwitch name="remoteImages" />
    </SettingsRow>
    <SettingsRow
      description={m.sender_pictures_description()}
      label={m.sender_pictures_label()}
    >
      <PreferenceSwitch name="senderPictures" />
    </SettingsRow>
    <CategoriesSetting />
  </>
);

const Notifications = () => (
  <>
    <NotificationsSetting />
    <SettingsRow
      description={m.toast_position_description()}
      label={m.toast_position_label()}
    >
      <ToastPositionPicker />
    </SettingsRow>
  </>
);

const Shortcuts = () => (
  <>
    <SettingsRow
      description={m.shortcuts_description()}
      label={m.shortcuts_label()}
    >
      <PreferenceSwitch name="shortcuts" />
    </SettingsRow>
    <ShortcutsList />
  </>
);

const GROUP_SETTINGS: Readonly<Record<SettingsGroupId, ComponentType>> = {
  account: AccountsSetting,
  agents: AgentsSetting,
  appearance: Appearance,
  notifications: Notifications,
  reading: Reading,
  shortcuts: Shortcuts,
  writing: SignatureSetting,
};

export const GroupSettings = ({ id }: { readonly id: SettingsGroupId }) => {
  const Settings = GROUP_SETTINGS[id];

  return <Settings />;
};
