import { RiRefreshLine, RiWifiOffLine } from "@remixicon/react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

import { useOffline } from "#/modules/offline/connection.ts";

/** `RetryAlert` where only an icon fits: its tooltip says what failed. */
export const RetryIcon = ({
  isRetrying,
  message,
  onRetry,
}: {
  readonly isRetrying: boolean;
  readonly message: string;
  readonly onRetry: () => Promise<void>;
}) => {
  const offline = useOffline();

  return (
    <div role="alert">
      <Tooltip type="label">
        <TooltipTrigger
          render={
            <Button
              disabled={isRetrying}
              focusableWhenDisabled
              onClick={onRetry}
              size="icon"
              variant={offline ? "ghost" : "destructive"}
            />
          }
        >
          {offline ? (
            <RiWifiOffLine aria-hidden />
          ) : (
            <RiRefreshLine aria-hidden />
          )}
        </TooltipTrigger>
        <TooltipContent side="right">
          {offline ? m.offline_not_available_title() : message}{" "}
          {m.common_try_again()}
        </TooltipContent>
      </Tooltip>
    </div>
  );
};
