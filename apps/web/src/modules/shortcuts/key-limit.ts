import {
  areHotkeysEqual,
  isHotkeySequence,
  parseHotkey,
} from "@tanstack/react-hotkeys";
import type { AppHotkeyId, Hotkey, HotkeyChord } from "@tanstack/react-hotkeys";

import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

const FIXED = [
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "Enter",
  "Escape",
  "Space",
  "Tab",
  "Mod+A",
  "Mod+B",
  "Mod+C",
  "Mod+E",
  "Mod+I",
  "Mod+U",
  "Mod+V",
  "Mod+X",
  "Mod+Y",
  "Mod+Z",
  "Mod+Shift+7",
  "Mod+Shift+8",
  "Mod+Shift+B",
  "Mod+Shift+S",
  "Mod+Shift+V",
  "Mod+Shift+Z",
] as const;

const stepsOf = (hotkey: Hotkey) =>
  isHotkeySequence(hotkey) ? hotkey : ([hotkey] as const);

const isTyped = (step: HotkeyChord) => {
  const { ctrl, meta } = parseHotkey(step);

  return !ctrl && !meta;
};

/**
 * Why a shortcut cannot take a key that no other has: the key is `fixed`, such as an arrow or the editor's own, or it
 * would be `typed` in the message that the shortcut sends.
 */
export const keyLimit = (id: AppHotkeyId, hotkey: Hotkey) => {
  if (areHotkeysEqual(hotkey, appHotkeys[id].defaultHotkey)) {
    return null;
  }

  const steps = stepsOf(hotkey);

  if (steps.some((step) => FIXED.some((key) => areHotkeysEqual(key, step)))) {
    return "fixed";
  }

  return id === "compose.send" && steps.some(isTyped) ? "typed" : null;
};
