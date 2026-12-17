import type { AppHotkeyId } from "@tanstack/react-hotkeys";

import { ShortcutKey } from "#/modules/shortcuts/shortcut-key.tsx";

/** The key that does the same as a menu item, at its end. Screen readers skip it: the item's name stays its words. */
export const MenuKey = ({ id }: { readonly id: AppHotkeyId | null }) =>
  id === null ? null : (
    <span
      aria-hidden
      className="text-muted-foreground ml-auto pl-6 text-xs font-normal pointer-coarse:hidden"
    >
      <ShortcutKey id={id} />
    </span>
  );
