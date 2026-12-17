import { RiArrowLeftLine } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import { Logo } from "@courriel/brand/logo";
import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";
import { ResizeHandle } from "@courriel/ui/resize-handle";
import { SidebarContent, SidebarHeader } from "@courriel/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

import { AgentsSetting } from "#/modules/desktop/agents-setting.tsx";
import { isDesktop } from "#/modules/desktop/is-desktop.ts";
import { NotificationsSetting } from "#/modules/notifications/notifications-setting.tsx";
import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { ColorSchemeSwitcher } from "#/modules/preferences/color-scheme-switcher.tsx";
import { LanguageSwitcher } from "#/modules/preferences/language-switcher.tsx";
import { usePanelWidth } from "#/modules/preferences/panel-width.ts";
import { PreferenceSwitch } from "#/modules/preferences/preference-switch.tsx";
import { ToastPositionPicker } from "#/modules/preferences/toast-position-picker.tsx";
import { InstallAppButton } from "#/modules/pwa/install-app-button.tsx";
import { AccountsSetting } from "#/modules/settings/accounts-setting.tsx";
import { CategoriesSetting } from "#/modules/settings/categories-setting.tsx";
import { LookSettings } from "#/modules/settings/look-settings.tsx";
import { SettingsGroup } from "#/modules/settings/settings-group.tsx";
import { SettingsNav } from "#/modules/settings/settings-nav.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";
import { SignatureSetting } from "#/modules/settings/signature-setting.tsx";
import { ShortcutsList } from "#/modules/shortcuts/shortcuts-list.tsx";

export const SettingsPage = () => {
  const size = usePanelWidth("sidebar");

  return (
    <div className="flex min-h-dvh">
      <aside className="bg-sidebar text-sidebar-foreground border-sidebar-border sticky top-0 hidden h-dvh w-(--panel-width,15rem) max-w-3/10 shrink-0 flex-col border-r lg:flex">
        <SidebarHeader className="window-drag pl-window-buttons-5 h-14 justify-center">
          <Logo className="text-xl" label={m.common_app_name()} />
        </SidebarHeader>
        <SidebarContent>
          <SettingsNav />
        </SidebarContent>
        <ResizeHandle {...size} label={m.ui_sidebar_resize()} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="window-drag bg-background/80 pt-safe sticky top-0 z-10 border-b backdrop-blur-xl backdrop-saturate-150">
          <div className="pl-window-buttons-2 flex h-14 items-center gap-1 pr-2 md:pr-6 lg:pl-4">
            <Tooltip type="label">
              <TooltipTrigger
                render={
                  <Link
                    className={buttonVariants({
                      size: "icon",
                      variant: "ghost",
                    })}
                    to="/"
                  />
                }
              >
                <RiArrowLeftLine aria-hidden />
              </TooltipTrigger>
              <TooltipContent>{m.settings_back()}</TooltipContent>
            </Tooltip>
            <h1 className="font-heading min-w-0 flex-1 truncate text-lg font-semibold">
              {m.settings_title()}
            </h1>
            <InstallAppButton />
          </div>
        </header>
        <main className="pb-safe-8 mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-8 md:px-6">
          <OfflineBanner />
          <SettingsGroup id="account">
            <AccountsSetting />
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
              <PreferenceSwitch name="remoteImages" />
            </SettingsRow>
            <SettingsRow
              description={m.sender_pictures_description()}
              label={m.sender_pictures_label()}
            >
              <PreferenceSwitch name="senderPictures" />
            </SettingsRow>
            <CategoriesSetting />
          </SettingsGroup>
          <SettingsGroup id="writing">
            <SignatureSetting />
          </SettingsGroup>
          <SettingsGroup id="notifications">
            <NotificationsSetting />
            <SettingsRow
              description={m.toast_position_description()}
              label={m.toast_position_label()}
            >
              <ToastPositionPicker />
            </SettingsRow>
          </SettingsGroup>
          {isDesktop() ? (
            <SettingsGroup id="agents">
              <AgentsSetting />
            </SettingsGroup>
          ) : null}
          <SettingsGroup id="shortcuts">
            <SettingsRow
              description={m.shortcuts_description()}
              label={m.shortcuts_label()}
            >
              <PreferenceSwitch name="shortcuts" />
            </SettingsRow>
            <ShortcutsList />
          </SettingsGroup>
        </main>
      </div>
    </div>
  );
};
