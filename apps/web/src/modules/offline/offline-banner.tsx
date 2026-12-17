import { RiWifiOffLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";

import { useOffline } from "#/modules/offline/connection.ts";

/** Says the network is gone. `isCompact` keeps the icon alone, where the words have no room. */
export const OfflineBanner = ({
  className = "",
  isCompact = false,
}: {
  readonly className?: string;
  readonly isCompact?: boolean;
}) => {
  const offline = useOffline();

  if (!offline) {
    return null;
  }

  return (
    <output
      className={`bg-muted text-muted-foreground flex shrink-0 items-center justify-center gap-1.5 rounded-4xl px-2.5 py-1 text-xs font-medium ${className}`}
    >
      <RiWifiOffLine aria-hidden className="size-3.5" />
      <span className={isCompact ? "sr-only" : ""}>{m.offline_banner()}</span>
    </output>
  );
};
