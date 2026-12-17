import { useRef } from "react";

import type { ACCENTS, CORNERS } from "@courriel/brand/presets";
import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { ChoiceCard, ChoiceCards } from "@courriel/ui/choice-cards";
import { usePreference } from "@courriel/ui/preferences";
import { SettingsCardFooter } from "@courriel/ui/settings-card";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const ACCENT_NAMES = {
  blue: m.accent_blue,
  green: m.accent_green,
  neutral: m.accent_neutral,
  orange: m.accent_orange,
  rose: m.accent_rose,
  violet: m.accent_violet,
} as const satisfies Record<(typeof ACCENTS)[number], () => string>;

const CORNERS_NAMES = {
  rounded: m.corners_rounded,
  square: m.corners_square,
} as const satisfies Record<(typeof CORNERS)[number], () => string>;

export const LookSettings = () => {
  const { accent, corners } = usePreferences();
  const { value: accentValue } = usePreference(accent);
  const { value: cornersValue } = usePreference(corners);
  const defaultAccent = useRef<HTMLButtonElement>(null);

  const isDefault =
    accentValue === accent.defaultValue &&
    cornersValue === corners.defaultValue;

  const reset = () => {
    accent.set(accent.defaultValue);
    corners.set(corners.defaultValue);
    // WARNING: the button goes away once the look is the default, and would take the keyboard's place in the page with it.
    defaultAccent.current?.focus();
  };

  return (
    <>
      <SettingsRow
        description={m.accent_description()}
        label={m.accent_label()}
      >
        <ChoiceCards
          className="grid-cols-3"
          onValueChange={(next) => {
            if (next !== null) {
              accent.set(next);
            }
          }}
          value={accentValue}
        >
          {accent.values.map((each) => (
            <ChoiceCard
              key={each}
              preview={
                <span
                  className="bg-primary flex h-8 items-center justify-center rounded-xl"
                  data-accent={each}
                >
                  <span className="bg-primary-foreground h-1 w-6 rounded-full" />
                </span>
              }
              ref={each === accent.defaultValue ? defaultAccent : undefined}
              value={each}
            >
              {ACCENT_NAMES[each]()}
            </ChoiceCard>
          ))}
        </ChoiceCards>
      </SettingsRow>
      <SettingsRow
        description={m.corners_description()}
        label={m.corners_label()}
      >
        <ChoiceCards
          className="grid-cols-2"
          onValueChange={(next) => {
            if (next !== null) {
              corners.set(next);
            }
          }}
          value={cornersValue}
        >
          {corners.values.map((each) => (
            <ChoiceCard
              key={each}
              preview={
                <span
                  className="bg-muted border-muted-foreground/60 block h-10 rounded-4xl border-2"
                  data-corners={each}
                />
              }
              value={each}
            >
              {CORNERS_NAMES[each]()}
            </ChoiceCard>
          ))}
        </ChoiceCards>
      </SettingsRow>
      {isDefault ? null : (
        <SettingsCardFooter>
          <Button onClick={reset} size="sm" variant="outline">
            {m.look_reset()}
          </Button>
        </SettingsCardFooter>
      )}
    </>
  );
};
