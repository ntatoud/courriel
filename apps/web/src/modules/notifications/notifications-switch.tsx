import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

import { permissionNow } from "#/modules/notifications/notify.ts";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

const HELP = {
  default: m.notifications_description,
  denied: m.notifications_blocked,
  granted: m.notifications_description,
  unsupported: m.notifications_unsupported,
} as const;

/** Asks the browser the first time it is set on, and says so when the browser refuses. */
export const NotificationsSwitch = () => {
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
    <div className="flex items-center gap-4">
      <Switch
        aria-label={m.notifications_label()}
        checked={value === "on" && permission === "granted"}
        disabled={isRefused}
        onCheckedChange={(isOn) => {
          void change(isOn);
        }}
      />
      <p className="text-muted-foreground text-sm">{HELP[permission]()}</p>
    </div>
  );
};
