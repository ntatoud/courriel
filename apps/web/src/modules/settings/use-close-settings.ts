import { useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { withoutSettings } from "#/modules/settings/settings-place.ts";

/** Closes the settings: back to the page they were opened over, or in place when the address opened them. */
export const useCloseSettings = () => {
  const { history } = useRouter();
  const navigate = useNavigate();
  const isLeaving = useRef(false);

  useEffect(
    () =>
      history.subscribe(() => {
        isLeaving.current = false;
      }),
    [history]
  );

  return () => {
    const { isSettingsOverPrevious = false } = history.location.state;

    // WARNING: going back takes a moment: asked twice meanwhile, it would leave the page too.
    if (isLeaving.current) {
      return;
    }

    isLeaving.current = true;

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
