import { useHotkeys } from "@tanstack/react-hotkeys";

import { m } from "@courriel/i18n/messages";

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
        hotkey: "Mod+Enter",
        options: {
          meta: { group: m.mail_shortcuts_write(), name: m.compose_send() },
        },
      },
    ],
    { enabled: isInside, ignoreInputs: false }
  );

  return null;
};
