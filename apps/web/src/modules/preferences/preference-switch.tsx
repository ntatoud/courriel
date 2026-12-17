import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import type { createSwitchPreference } from "#/modules/preferences/switch-preferences.ts";

export const PreferenceSwitch = ({
  preference,
}: {
  readonly preference: ReturnType<typeof createSwitchPreference>;
}) => {
  const { value } = usePreference(preference);

  return (
    <Switch
      checked={value === "on"}
      onCheckedChange={(isOn) => {
        preference.set(isOn ? "on" : "off");
      }}
    />
  );
};
