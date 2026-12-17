import { RiErrorWarningLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

import { useOffline } from "#/modules/offline/connection.ts";
import { NotAvailableOffline } from "#/modules/offline/not-available-offline.tsx";

/**
 * A load that failed: what failed, and a button to try again. Offline, it
 * says the page is not available offline instead.
 */
export const RetryAlert = ({
  action = m.common_try_again(),
  inRow = false,
  isRetrying,
  message,
  onRetry,
}: {
  /** For a load that asking again cannot mend. */
  readonly action?: string;
  /** In a row of a card: the failure takes one line. */
  readonly inRow?: boolean;
  readonly isRetrying: boolean;
  readonly message: string;
  readonly onRetry: () => Promise<void>;
}) => {
  const offline = useOffline();

  if (offline) {
    return (
      <NotAvailableOffline
        inRow={inRow}
        isRetrying={isRetrying}
        onRetry={onRetry}
      />
    );
  }

  return (
    <div
      className={
        inRow
          ? "flex flex-wrap items-center gap-x-4 gap-y-2"
          : "flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center text-balance"
      }
      role="alert"
    >
      {inRow ? null : (
        <RiErrorWarningLine aria-hidden className="text-destructive size-8" />
      )}
      <p className="text-muted-foreground max-w-sm text-sm">{message}</p>
      <Button
        disabled={isRetrying}
        onClick={onRetry}
        size="sm"
        variant="outline"
      >
        {action}
      </Button>
    </div>
  );
};
