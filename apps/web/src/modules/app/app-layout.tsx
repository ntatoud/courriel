import { RiSettings3Line } from "@remixicon/react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Logo } from "@courriel/brand/logo";
import { m } from "@courriel/i18n/messages";
import { buttonVariants } from "@courriel/ui/button";

import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { SettingsLink } from "#/modules/settings/settings-link.tsx";

export const AppLayout = ({ children }: { readonly children: ReactNode }) => (
  <div className="flex min-h-dvh flex-col">
    <header className="window-drag scroll-edge scroll-edge-fade-7 scroll-edge-overhang-4 pt-safe sticky top-0 z-10">
      <nav
        aria-label={m.app_main_navigation()}
        className="px-safe-6 pl-window-buttons-in-3xl mx-auto flex h-14 max-w-3xl items-center"
      >
        <Link
          className="focus-visible:ring-ring/50 rounded-md outline-none focus-visible:ring-3"
          to="/"
        >
          <Logo className="text-2xl" label={m.common_app_name()} />
        </Link>
        <SettingsLink
          aria-label={m.settings_title()}
          className={buttonVariants({
            className: "ml-auto",
            size: "icon",
            variant: "ghost",
          })}
          // WARNING: Safari gives a link pressed no focus, so the settings would not give it back once closed.
          onClick={({ currentTarget }) => {
            currentTarget.focus();
          }}
        >
          <RiSettings3Line aria-hidden />
        </SettingsLink>
      </nav>
    </header>
    <main className="pb-safe-8 px-safe-4 md:px-safe-6 mx-auto flex w-full max-w-3xl flex-1 flex-col pt-8">
      <OfflineBanner className="mb-4 self-center" />
      {children}
    </main>
  </div>
);
