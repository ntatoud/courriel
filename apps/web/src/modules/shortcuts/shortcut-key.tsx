import { useAppHotkeys, useFormatForDisplay } from "@tanstack/react-hotkeys";
import type { AppHotkeyId } from "@tanstack/react-hotkeys";

/** The key of a shortcut, in the tooltip of the button that does the same; nothing when the User left it without one. */
export const ShortcutKey = ({ id }: { readonly id: AppHotkeyId }) => {
  const { hotkey } = useAppHotkeys()[id];
  const formatForDisplay = useFormatForDisplay();

  return hotkey === null ? null : (
    <kbd className="opacity-70" data-slot="kbd">
      {formatForDisplay(hotkey)}
    </kbd>
  );
};
