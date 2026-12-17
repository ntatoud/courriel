import { useEffect, useRef } from "react";

import type { SettingsGroupId } from "#/modules/settings/settings-groups.ts";

/** On a phone, the pane with the focus gives way to the other: the focus follows, to the group, or back to its link. */
export const useFocusOnPane = (open: SettingsGroupId | null) => {
  const panes = useRef<HTMLDivElement>(null);
  const previous = useRef(open);

  useEffect(() => {
    const { current: left } = previous;
    previous.current = open;

    if (left === open || document.activeElement !== document.body) {
      return;
    }

    panes.current
      ?.querySelector<HTMLElement>(
        open === null
          ? `[data-group="${left ?? ""}"]`
          : "section:not([hidden]) > h2"
      )
      ?.focus();
  }, [open]);

  return panes;
};
