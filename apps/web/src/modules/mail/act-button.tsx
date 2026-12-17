import type { ReactElement } from "react";

import { Button } from "@courriel/ui/button";

import { HotkeyTooltip } from "#/modules/app/hotkey-tooltip.tsx";
import { shortcutOf } from "#/modules/mail/act-shortcut.ts";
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
    <HotkeyTooltip
      button={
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
      label={label}
      shortcut={shortcutOf(asked)}
    >
      {icon}
    </HotkeyTooltip>
  );
};
