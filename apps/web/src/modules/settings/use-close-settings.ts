import { useNavigate, useRouter } from "@tanstack/react-router";
import { useRef } from "react";

import { withoutSettings } from "#/modules/settings/settings-place.ts";

/** Closes the settings: back to the page they were opened over, or in place when the address opened them. */
export const useCloseSettings = () => {
  const { history } = useRouter();
  const navigate = useNavigate();
  const left = useRef<string | undefined>(undefined);

  return () => {
    const { __TSR_key: entry, isSettingsOverPrevious = false } =
      history.location.state;

    // WARNING: going back takes a moment: asked twice meanwhile, it would leave the page too.
    if (entry !== undefined && left.current === entry) {
      return;
    }

    left.current = entry;

    if (isSettingsOverPrevious) {
      history.back();
    } else {
      void navigate({
        replace: true,
        resetScroll: false,
        search: withoutSettings,
        to: ".",
        unsafeRelative: "path",
      });
    }
  };
};
