import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

export const ShortcutsSwitch = () => {
  const { shortcuts } = usePreferences();
  const { value } = usePreference(shortcuts);

  return (
    <div className="flex items-center gap-4">
      <Switch
        aria-label={m.shortcuts_label()}
        checked={value === "on"}
        onCheckedChange={(isOn) => {
          shortcuts.set(isOn ? "on" : "off");
        }}
      />
      <p className="text-muted-foreground text-sm">
        {m.shortcuts_description()}
      </p>
    </div>
  );
};
