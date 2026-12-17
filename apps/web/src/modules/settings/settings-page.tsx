import { RiArrowLeftLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";

import { PageHeader } from "#/modules/app/page-header.tsx";
import { NotificationsSetting } from "#/modules/notifications/notifications-setting.tsx";
import { ColorSchemeSwitcher } from "#/modules/preferences/color-scheme-switcher.tsx";
import { LanguageSwitcher } from "#/modules/preferences/language-switcher.tsx";
import { RemoteImagesSwitch } from "#/modules/preferences/remote-images-switch.tsx";
import { ShortcutsSwitch } from "#/modules/preferences/shortcuts-switch.tsx";
import { InstallAppButton } from "#/modules/pwa/install-app-button.tsx";
import { AccountSetting } from "#/modules/settings/account-setting.tsx";
import { LookSettings } from "#/modules/settings/look-settings.tsx";
import { SettingsGroup } from "#/modules/settings/settings-group.tsx";
import { SettingsNav } from "#/modules/settings/settings-nav.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";
import { SignatureSetting } from "#/modules/settings/signature-setting.tsx";
import { ShortcutsList } from "#/modules/shortcuts/shortcuts-list.tsx";

export const SettingsPage = () => {
  const [timesForgotten, setTimesForgotten] = useState(0);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col items-start gap-2 *:last:w-full">
        <Link
          className={buttonVariants({
            className: "-ml-2.5",
            size: "sm",
            variant: "ghost",
          })}
          to="/"
        >
          <RiArrowLeftLine aria-hidden data-icon="inline-start" />
          {m.settings_back()}
        </Link>
        <PageHeader action={<InstallAppButton />} title={m.settings_title()} />
      </div>
      <div className="flex items-start gap-10">
        <SettingsNav className="top-safe-24 sticky hidden w-44 shrink-0 lg:block" />
        <div className="flex min-w-0 flex-1 flex-col gap-8">
          <SettingsGroup id="account">
            <AccountSetting
              onForget={() => {
                setTimesForgotten((times) => times + 1);
              }}
            />
          </SettingsGroup>
          <SettingsGroup id="appearance">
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
          </SettingsGroup>
          <SettingsGroup id="reading">
            <SettingsRow
              description={m.images_description()}
              label={m.images_label()}
            >
              <RemoteImagesSwitch />
            </SettingsRow>
          </SettingsGroup>
          <SettingsGroup id="writing">
            <SignatureSetting key={timesForgotten} />
          </SettingsGroup>
          <SettingsGroup id="notifications">
            <NotificationsSetting />
          </SettingsGroup>
          <SettingsGroup id="shortcuts">
            <SettingsRow
              description={m.shortcuts_description()}
              label={m.shortcuts_label()}
            >
              <ShortcutsSwitch />
            </SettingsRow>
            <ShortcutsList />
          </SettingsGroup>
        </div>
      </div>
    </div>
  );
};
