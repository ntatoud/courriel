import { HotkeysProvider } from "@tanstack/react-hotkeys";
import type { ReactNode } from "react";

import { usePreference } from "@courriel/ui/preferences";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

export const ShortcutsProvider = ({
  children,
}: {
  readonly children: ReactNode;
}) => {
  const { value } = usePreference(usePreferences().shortcuts);

  return (
    <HotkeysProvider suspendCharacterKeys={value === "off"}>
      {children}
    </HotkeysProvider>
  );
};
