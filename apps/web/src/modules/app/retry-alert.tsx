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
  /** In a row of a card: the offline state takes one line. */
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
    <p
      className="text-destructive flex items-center gap-2 text-sm"
      role="alert"
    >
      <span>{message}</span>
      <Button disabled={isRetrying} onClick={onRetry} size="sm" variant="link">
        {action}
      </Button>
    </p>
  );
};
