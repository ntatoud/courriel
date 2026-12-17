import { useFormatForDisplay } from "@tanstack/react-hotkeys";
import type { Hotkey } from "@tanstack/react-hotkeys";
import type { ReactElement, ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

export const HotkeyTooltip = ({
  button,
  children,
  hotkey,
  label,
}: {
  readonly button: ReactElement;
  readonly children: ReactNode;
  readonly hotkey: Hotkey | null;
  readonly label: string;
}) => {
  const formatForDisplay = useFormatForDisplay();

  return (
    <Tooltip>
      <TooltipTrigger render={button}>{children}</TooltipTrigger>
      <TooltipContent>
        {label}
        {hotkey === null ? null : (
          <kbd className="opacity-70" data-slot="kbd">
            {formatForDisplay(hotkey)}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  );
};
