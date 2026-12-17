import { AppHotkeysStore, isCustomHotkey } from "@tanstack/react-hotkeys";
import type { CustomHotkeys } from "@tanstack/react-hotkeys";
import { Option, Predicate, Schema } from "effect";

import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";
import { keyLimit } from "#/modules/shortcuts/key-limit.ts";

const KEY = "shortcuts";

const decode = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.declare((saved): saved is CustomHotkeys => Predicate.isObject(saved))
  )
);

type Shortcuts = AppHotkeysStore<typeof appHotkeys>;

const isUnusable = (
  shortcuts: Shortcuts,
  { hotkey, id }: (typeof appHotkeys)[keyof typeof appHotkeys]
) =>
  hotkey !== null &&
  (keyLimit(id, hotkey) !== null ||
    shortcuts.findConflicts(id, hotkey).length > 0);

const dropUnusable = (shortcuts: Shortcuts): CustomHotkeys => {
  const unusable = Object.values(shortcuts.appHotkeys).find(
    (shortcut) => isCustomHotkey(shortcut) && isUnusable(shortcuts, shortcut)
  );

  if (unusable === undefined) {
    return shortcuts.customHotkeys;
  }

  shortcuts.resetCustomHotkey(unusable.id);

  return dropUnusable(shortcuts);
};

/** The keys the User changed, out of what this device kept: one it cannot use, or that two shortcuts claim, is left out. */
export const readCustomHotkeys = (kept: string | null) =>
  dropUnusable(
    new AppHotkeysStore(appHotkeys, {
      customHotkeys: Option.getOrNull(decode(kept)),
    })
  );

export const keptCustomHotkeys = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const watchers = new Set<() => void>();

export const keepCustomHotkeys = (custom: CustomHotkeys) => {
  try {
    if (Object.keys(custom).length === 0) {
      localStorage.removeItem(KEY);
    } else {
      localStorage.setItem(KEY, JSON.stringify(custom));
    }
  } catch {
    // WARNING: a full or blocked storage keeps the keys for this visit only.
  }

  // WARNING: `storage` fires in the other tabs only; unaware of its own write, this one would take their reset for no change.
  for (const onChange of watchers) {
    onChange();
  }
};

export const watchCustomHotkeys = (onChange: () => void) => {
  watchers.add(onChange);
  globalThis.addEventListener("storage", onChange);

  return () => {
    watchers.delete(onChange);
    globalThis.removeEventListener("storage", onChange);
  };
};
