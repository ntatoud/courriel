import type { ReactElement } from "react";

import { Button } from "@courriel/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

import type { Act, Target } from "#/modules/mail/mail-act.ts";
import { useTriage } from "#/modules/mail/triage-context.ts";

export const ActButton = ({
  act: asked,
  icon,
  label,
  size = "icon",
  targets,
}: {
  readonly act: Act;
  readonly icon: ReactElement;
  readonly label: string;
  readonly size?: "icon" | "icon-sm";
  readonly targets: readonly Target[];
}) => {
  const { act, isOffline } = useTriage();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label={label}
            disabled={isOffline}
            focusableWhenDisabled
            onClick={async () => {
              await act(asked, targets);
            }}
            size={size}
            variant="ghost"
          />
        }
      >
        {icon}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
};
