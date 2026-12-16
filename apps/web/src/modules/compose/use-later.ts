import { useEffect, useRef } from "react";
import type { RefObject } from "react";

import { m } from "@courriel/i18n/messages";
import { toast } from "@courriel/ui/toast";

import type { Draft } from "#/modules/compose/draft.ts";

const DELAY_MS = 8000;

/**
 * Runs what the User asked for after a moment in which it can be undone. An app put in the background may never run
 * again, so it then runs at once, as it does when the User closes the notice. Leaving the page asks first while some of it waits, or `open` has files, which this
 * device does not keep.
 */
export const useLater = (open: RefObject<Draft | null>) => {
  const waiting = useRef(new Set<() => void>());

  useEffect(() => {
    const runHidden = () => {
      if (document.visibilityState === "hidden") {
        for (const run of waiting.current) {
          run();
        }
      }
    };

    const askFirst = (event: BeforeUnloadEvent) => {
      if (waiting.current.size > 0 || (open.current?.files.length ?? 0) > 0) {
        event.preventDefault();
      }
    };

    document.addEventListener("visibilitychange", runHidden);
    window.addEventListener("beforeunload", askFirst);

    return () => {
      document.removeEventListener("visibilitychange", runHidden);
      window.removeEventListener("beforeunload", askFirst);
    };
  }, [open]);

  return (
    said: string,
    {
      run,
      undo,
    }: { readonly run: () => Promise<void>; readonly undo: () => void }
  ) => {
    const settle = () => {
      const isWaiting = waiting.current.delete(runNow);

      if (isWaiting) {
        clearTimeout(timer);
        toast.dismiss(shown);
      }

      return isWaiting;
    };

    const runNow = () => {
      if (settle()) {
        void run();
      }
    };

    const shown = toast(said, {
      action: {
        label: m.common_undo(),
        onAction: () => {
          if (settle()) {
            undo();
          }
        },
      },
      duration: Infinity,
      onDismiss: runNow,
    });

    const timer = setTimeout(runNow, DELAY_MS);
    waiting.current.add(runNow);
  };
};
