import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

export const ShortcutsSwitch = () => {
  const { shortcuts } = usePreferences();
  const { value } = usePreference(shortcuts);

  return (
    <Switch
      checked={value === "on"}
      onCheckedChange={(isOn) => {
        shortcuts.set(isOn ? "on" : "off");
      }}
    />
  );
};
