import { useHotkeys } from "@tanstack/react-hotkeys";

import { appHotkeys } from "#/modules/shortcuts/app-hotkeys.ts";

/** Apart from the composer, so that its keys belong to the scope of the composer, not to the page's. */
export const ComposerKeys = ({
  isInside,
  onSend,
}: {
  readonly isInside: boolean;
  readonly onSend: () => void;
}) => {
  useHotkeys(
    [
      {
        callback: onSend,
        hotkey: appHotkeys["compose.send"],
      },
    ],
    { enabled: isInside, ignoreInputs: false }
  );

  return null;
};
