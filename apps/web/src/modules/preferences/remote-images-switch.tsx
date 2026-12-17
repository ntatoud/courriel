import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

export const RemoteImagesSwitch = () => {
  const { remoteImages } = usePreferences();
  const { value } = usePreference(remoteImages);

  return (
    <Switch
      checked={value === "on"}
      onCheckedChange={(isOn) => {
        remoteImages.set(isOn ? "on" : "off");
      }}
    />
  );
};
