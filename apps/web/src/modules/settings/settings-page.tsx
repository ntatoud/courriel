import { m } from "@courriel/i18n/messages";

import { PageHeader } from "#/modules/app/page-header.tsx";
import { NotificationsSwitch } from "#/modules/notifications/notifications-switch.tsx";
import { ColorSchemeSwitcher } from "#/modules/preferences/color-scheme-switcher.tsx";
import { LanguageSwitcher } from "#/modules/preferences/language-switcher.tsx";
import { RemoteImagesSwitch } from "#/modules/preferences/remote-images-switch.tsx";
import { ShortcutsSwitch } from "#/modules/preferences/shortcuts-switch.tsx";
import { InstallAppButton } from "#/modules/pwa/install-app-button.tsx";
import { AccountSetting } from "#/modules/settings/account-setting.tsx";
import { SignatureSetting } from "#/modules/settings/signature-setting.tsx";

const headingClassName = "font-heading text-xl font-semibold";

export const SettingsPage = () => (
  <div className="flex flex-col gap-8">
    <PageHeader action={<InstallAppButton />} title={m.settings_title()} />
    <section className="flex flex-col gap-4">
      <h2 className={headingClassName}>{m.settings_account()}</h2>
      <AccountSetting />
    </section>
    <section className="flex flex-col items-start gap-4">
      <h2 className={headingClassName}>{m.notifications_label()}</h2>
      <NotificationsSwitch />
    </section>
    <section className="flex flex-col items-start gap-4">
      <h2 className={headingClassName}>{m.signature_label()}</h2>
      <SignatureSetting />
    </section>
    <section className="flex flex-col items-start gap-4">
      <h2 className={headingClassName}>{m.images_label()}</h2>
      <RemoteImagesSwitch />
    </section>
    <section className="flex flex-col items-start gap-4">
      <h2 className={headingClassName}>{m.language_label()}</h2>
      <LanguageSwitcher />
    </section>
    <section className="flex flex-col items-start gap-4">
      <h2 className={headingClassName}>{m.color_scheme_label()}</h2>
      <ColorSchemeSwitcher />
    </section>
    <section className="flex flex-col items-start gap-4">
      <h2 className={headingClassName}>{m.shortcuts_label()}</h2>
      <ShortcutsSwitch />
    </section>
  </div>
);
