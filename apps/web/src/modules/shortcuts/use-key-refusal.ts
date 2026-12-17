import { useCustomHotkeys, useFormatForDisplay } from "@tanstack/react-hotkeys";
import type {
  AppHotkeyId,
  Hotkey,
  RecordedKeyPresses,
} from "@tanstack/react-hotkeys";

import { m } from "@courriel/i18n/messages";

import { keyLimit } from "#/modules/shortcuts/key-limit.ts";
import {
  isShortcutId,
  shortcutName,
} from "#/modules/shortcuts/shortcut-groups.ts";

const LIMITS = {
  fixed: m.shortcuts_fixed,
  typed: m.shortcuts_typed,
} as const;

/** Why a shortcut cannot take a key, as the User reads it, or `null` when it can. */
export const useKeyRefusal = () => {
  const { findConflicts } = useCustomHotkeys();
  const formatForDisplay = useFormatForDisplay();

  return (id: AppHotkeyId, hotkey: Hotkey, pressed?: RecordedKeyPresses) => {
    const limit = keyLimit(id, hotkey);

    if (limit !== null) {
      return LIMITS[limit]();
    }

    const [taken] = findConflicts(id, hotkey, pressed);

    return taken === undefined ||
      taken.hotkey === null ||
      !isShortcutId(taken.id)
      ? null
      : m.shortcuts_used({
          keys: formatForDisplay(taken.hotkey),
          name: shortcutName(taken.id),
        });
  };
};
