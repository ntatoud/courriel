import { HotkeysProvider } from "@tanstack/react-hotkeys";
import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { usePreference } from "@courriel/ui/preferences";

import { UndoKey } from "#/modules/app/undo-toast.tsx";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";
import {
  keepCustomHotkeys,
  keptCustomHotkeys,
  readCustomHotkeys,
  watchCustomHotkeys,
} from "#/modules/shortcuts/custom-hotkeys.ts";

const keptOnServer = () => null;

export const ShortcutsProvider = ({
  children,
}: {
  readonly children: ReactNode;
}) => {
  const { value } = usePreference(usePreferences().shortcuts);

  const kept = useSyncExternalStore(
    watchCustomHotkeys,
    keptCustomHotkeys,
    keptOnServer
  );

  return (
    <HotkeysProvider
      appHotkeys={appHotkeys}
      customHotkeys={readCustomHotkeys(kept)}
      onCustomHotkeysChange={keepCustomHotkeys}
      suspendCharacterKeys={value === "off"}
    >
      {children}
      <UndoKey />
    </HotkeysProvider>
  );
};
