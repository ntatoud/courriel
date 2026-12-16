import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";
import type { ColorSchemeValue } from "@courriel/ui/preferences";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@courriel/ui/segmented-control";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

const LABELS = {
  dark: m.color_scheme_dark,
  light: m.color_scheme_light,
  system: m.color_scheme_system,
} as const satisfies Record<ColorSchemeValue, () => string>;

/** Saves the Color scheme chosen; the page follows it at once, through `data-color-scheme`. */
export const ColorSchemeSwitcher = () => {
  const { colorScheme } = usePreferences();
  const { value } = usePreference(colorScheme);

  return (
    <SegmentedControl<ColorSchemeValue>
      aria-label={m.color_scheme_label()}
      onValueChange={(next) => {
        if (next !== null) {
          colorScheme.set(next);
        }
      }}
      value={value}
    >
      {colorScheme.values.map((scheme) => (
        <SegmentedControlItem key={scheme} value={scheme}>
          {LABELS[scheme]()}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
};
