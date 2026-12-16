import { RiWifiOffLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";

import { useOffline } from "#/modules/offline/connection.ts";

export const OfflineBanner = () => {
  const offline = useOffline();

  if (!offline) {
    return null;
  }

  return (
    <output className="bg-muted text-muted-foreground mb-4 flex items-center justify-center gap-2 self-center rounded-full px-3 py-1.5 text-xs">
      <RiWifiOffLine aria-hidden className="size-3.5" />
      {m.offline_banner()}
    </output>
  );
};
