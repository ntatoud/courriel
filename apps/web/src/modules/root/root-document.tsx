import { TanStackDevtools } from "@tanstack/react-devtools";
import { HeadContent, Scripts } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import type { ReactNode } from "react";

import { getLocale } from "@courriel/i18n/runtime";

import { AppToaster } from "#/modules/app/undo-toast.tsx";
import { PreferencesProvider } from "#/modules/preferences/preferences-provider.tsx";
import { ShortcutsProvider } from "#/modules/preferences/shortcuts-provider.tsx";
import { ThemeColor } from "#/modules/pwa/theme-color.tsx";
import { requestCookie } from "#/modules/root/request-cookie.ts";

export const RootDocument = ({ children }: { children: ReactNode }) => (
  <html lang={getLocale()} suppressHydrationWarning>
    <head>
      <HeadContent />
    </head>
    <body>
      <PreferencesProvider cookie={requestCookie()}>
        <ThemeColor />
        <ShortcutsProvider>{children}</ShortcutsProvider>
        <AppToaster />
      </PreferencesProvider>
      <TanStackDevtools
        config={{ position: "bottom-right" }}
        plugins={[
          {
            name: "TanStack Router",
            render: <TanStackRouterDevtoolsPanel />,
          },
        ]}
      />
      <Scripts />
    </body>
  </html>
);
