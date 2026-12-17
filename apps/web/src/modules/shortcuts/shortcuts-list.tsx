import { useCustomHotkeys } from "@tanstack/react-hotkeys";
import type { AppHotkeyId } from "@tanstack/react-hotkeys";
import { useState } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { SettingsCardFooter } from "@courriel/ui/settings-card";

import { SHORTCUT_GROUPS } from "#/modules/shortcuts/shortcut-groups.ts";
import { ShortcutRow } from "#/modules/shortcuts/shortcut-row.tsx";

export const ShortcutsList = () => {
  const { customHotkeys, resetCustomHotkeys } = useCustomHotkeys();

  const [refused, setRefused] = useState<{
    readonly id: AppHotkeyId;
    readonly reason: string;
  } | null>(null);

  return (
    <>
      <p className="text-muted-foreground px-5 py-4 text-sm">
        {m.shortcuts_help()}
      </p>
      {SHORTCUT_GROUPS.map(({ ids, name }) => (
        <section className="flex flex-col gap-2 px-5 py-4" key={ids[0]}>
          <h3 className="text-muted-foreground text-xs font-medium">
            {name()}
          </h3>
          <ul className="flex flex-col gap-1">
            {ids.map((id) => (
              <ShortcutRow
                id={id}
                key={id}
                onRefuse={(reason) => {
                  setRefused(reason === null ? null : { id, reason });
                }}
                refusal={refused?.id === id ? refused.reason : null}
              />
            ))}
          </ul>
        </section>
      ))}
      <SettingsCardFooter>
        <Button
          disabled={Object.keys(customHotkeys).length === 0}
          focusableWhenDisabled
          onClick={() => {
            setRefused(null);
            resetCustomHotkeys();
          }}
          size="sm"
          variant="outline"
        >
          {m.shortcuts_reset_all()}
        </Button>
      </SettingsCardFooter>
    </>
  );
};
