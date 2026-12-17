import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

export const PreferenceSwitch = ({
  name,
}: {
  readonly name: "remoteImages" | "senderPictures" | "shortcuts";
}) => {
  const preference = usePreferences()[name];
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
