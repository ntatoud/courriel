import { m } from "@courriel/i18n/messages";
import { ChoiceCard, ChoiceCards } from "@courriel/ui/choice-cards";
import { usePreference } from "@courriel/ui/preferences";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import type { ToastPosition } from "#/modules/preferences/toast-position-preference.ts";

const NAMES = {
  "bottom-center": m.toast_position_bottom_center,
  "bottom-left": m.toast_position_bottom_left,
  "bottom-right": m.toast_position_bottom_right,
  "top-center": m.toast_position_top_center,
  "top-left": m.toast_position_top_left,
  "top-right": m.toast_position_top_right,
} as const satisfies Record<ToastPosition, () => string>;

const PREVIEW_PLACES = {
  "bottom-center": "items-end justify-center",
  "bottom-left": "items-end justify-start",
  "bottom-right": "items-end justify-end",
  "top-center": "items-start justify-center",
  "top-left": "items-start justify-start",
  "top-right": "items-start justify-end",
} as const satisfies Record<ToastPosition, string>;

export const ToastPositionPicker = () => {
  const { toastPosition } = usePreferences();
  const { value } = usePreference(toastPosition);

  return (
    <ChoiceCards
      className="grid-cols-3"
      onValueChange={(next) => {
        if (next !== null) {
          toastPosition.set(next);
        }
      }}
      value={value}
    >
      {toastPosition.values.map((each) => (
        <ChoiceCard
          className="px-1 text-xs"
          key={each}
          preview={
            <span
              className={`bg-muted flex h-10 rounded-xl border p-1.5 ${PREVIEW_PLACES[each]}`}
            >
              <span className="bg-primary h-2 w-2/5 rounded-full" />
            </span>
          }
          value={each}
        >
          {NAMES[each]()}
        </ChoiceCard>
      ))}
    </ChoiceCards>
  );
};
