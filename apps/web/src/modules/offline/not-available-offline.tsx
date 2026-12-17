import { RiWifiOffLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { EmptyState } from "#/modules/app/empty-state.tsx";

/**
 * A page whose data the device never kept, while offline. Its Try again
 * covers a server that is down while the device still has a network.
 */
export const NotAvailableOffline = ({
  inRow = false,
  isRetrying,
  onRetry,
}: {
  readonly inRow?: boolean;
  readonly isRetrying: boolean;
  readonly onRetry: () => Promise<void>;
}) => {
  const retry = (
    <Button disabled={isRetrying} onClick={onRetry} size="sm" variant="outline">
      {m.common_try_again()}
    </Button>
  );

  return inRow ? (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="text-muted-foreground text-sm">
        {m.offline_not_available_title()}
      </p>
      {retry}
    </div>
  ) : (
    <EmptyState
      action={retry}
      description={m.offline_not_available_description()}
      icon={<RiWifiOffLine aria-hidden />}
      title={m.offline_not_available_title()}
    />
  );
};
