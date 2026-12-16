import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

export const RemoteImagesSwitch = () => {
  const { remoteImages } = usePreferences();
  const { value } = usePreference(remoteImages);

  return (
    <div className="flex items-center gap-4">
      <Switch
        aria-label={m.images_label()}
        checked={value === "on"}
        onCheckedChange={(isOn) => {
          remoteImages.set(isOn ? "on" : "off");
        }}
      />
      <p className="text-muted-foreground text-sm">{m.images_description()}</p>
    </div>
  );
};
