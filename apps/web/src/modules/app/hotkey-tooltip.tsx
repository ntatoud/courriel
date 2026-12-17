import type { AppHotkeyId } from "@tanstack/react-hotkeys";
import type { ReactElement, ReactNode } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

import { ShortcutKey } from "#/modules/shortcuts/shortcut-key.tsx";

export const HotkeyTooltip = ({
  button,
  children,
  label,
  shortcut,
}: {
  readonly button: ReactElement;
  readonly children: ReactNode;
  readonly label: string;
  readonly shortcut: AppHotkeyId | null;
}) => (
  <Tooltip>
    <TooltipTrigger render={button}>{children}</TooltipTrigger>
    <TooltipContent>
      {label}
      {shortcut === null ? null : <ShortcutKey id={shortcut} />}
    </TooltipContent>
  </Tooltip>
);
