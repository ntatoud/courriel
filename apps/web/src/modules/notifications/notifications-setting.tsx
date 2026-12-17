import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import { permissionNow } from "#/modules/notifications/notify.ts";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const HELP = {
  default: m.notifications_description,
  denied: m.notifications_blocked,
  granted: m.notifications_description,
  unsupported: m.notifications_unsupported,
} as const;

/** Asks the browser the first time it is set on, and says so when the browser refuses. */
export const NotificationsSetting = () => {
  const { notifications } = usePreferences();
  const { value } = usePreference(notifications);
  const [permission, setPermission] = useState(permissionNow);
  const isRefused = permission === "denied" || permission === "unsupported";

  const change = async (isOn: boolean) => {
    if (!isOn) {
      notifications.set("off");

      return;
    }

    const answer = await Notification.requestPermission();
    setPermission(answer);
    notifications.set(answer === "granted" ? "on" : "off");
  };

  return (
    <SettingsRow
      description={HELP[permission]()}
      label={m.notifications_label()}
    >
      <Switch
        checked={value === "on" && permission === "granted"}
        disabled={isRefused}
        onCheckedChange={(isOn) => {
          void change(isOn);
        }}
      />
    </SettingsRow>
  );
};
