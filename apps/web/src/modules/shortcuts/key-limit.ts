import {
  areHotkeysEqual,
  detectPlatform,
  isHotkeySequence,
  parseHotkey,
} from "@tanstack/react-hotkeys";
import type { AppHotkeyId, Hotkey, HotkeyChord } from "@tanstack/react-hotkeys";

import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

const FIXED = [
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
  "Mod+Shift+1",
  "Mod+Shift+2",
  "Mod+Shift+3",
  "Mod+Shift+4",
  "Mod+Shift+5",
  "Mod+Shift+6",
  "Mod+Shift+7",
  "Mod+Shift+8",
  "Mod+Shift+9",
  "Mod+Alt+0",
  "Mod+Alt+C",
  "Mod+Shift+B",
  "Mod+Shift+S",
  "Mod+Shift+V",
  "Mod+Shift+Z",
] as const;

const FIXED_ON_MAC = [
  "Control+A",
  "Control+B",
  "Control+D",
  "Control+E",
  "Control+F",
  "Control+H",
  "Control+K",
  "Control+N",
  "Control+O",
  "Control+P",
  "Control+T",
  "Control+V",
  "Control+Y",
] as const;

const FIXED_WITH_ANY_MODIFIER = new Set([
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "Backspace",
  "Delete",
  "End",
  "Home",
  "PageDown",
  "PageUp",
]);

const isFixed = (step: HotkeyChord) => {
  const fixed =
    detectPlatform() === "mac" ? [...FIXED, ...FIXED_ON_MAC] : FIXED;

  const { code = "", key = code } = parseHotkey(step);

  return (
    FIXED_WITH_ANY_MODIFIER.has(key) ||
    fixed.some((taken) => areHotkeysEqual(taken, step))
  );
};

const stepsOf = (hotkey: Hotkey) =>
  isHotkeySequence(hotkey) ? hotkey : ([hotkey] as const);

const isTyped = (step: HotkeyChord) => {
  const { ctrl, meta } = parseHotkey(step);

  return !ctrl && !meta;
};

/**
 * Why a shortcut cannot take a key that no other has: the key is `fixed`, such as an arrow or one that edits text, or it
 * would be `typed` in the message that the shortcut sends.
 */
export const keyLimit = (id: AppHotkeyId, hotkey: Hotkey) => {
  if (areHotkeysEqual(hotkey, appHotkeys[id].defaultHotkey)) {
    return null;
  }

  const steps = stepsOf(hotkey);

  if (steps.some(isFixed)) {
    return "fixed";
  }

  return id === "compose.send" && steps.some(isTyped) ? "typed" : null;
};
