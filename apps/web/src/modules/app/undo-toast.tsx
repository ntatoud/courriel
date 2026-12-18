import { useFormatForDisplay, useHotkey } from "@tanstack/react-hotkeys";
import { useSyncExternalStore } from "react";

import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";
import { Toaster, toast } from "@courriel/ui/toast";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { TOAST_PLACES } from "#/modules/preferences/toast-position-preference.ts";

const UNDO_KEY = "Mod+Z";
const UNDOABLE = Symbol("undoable");

/** Shows what was done with a button to undo it, which `UndoKey` also presses; returns the id of the toast. Given the `id` of a toast still shown, it changes that toast and starts its time again. */
export const toastUndo = (
  said: string,
  onAction: () => void,
  options: {
    readonly description?: string;
    readonly duration?: number;
    readonly id?: string;
    readonly onDismiss?: () => void;
  } = {}
) =>
  toast(said, {
    ...options,
    action: { label: m.common_undo(), onAction },
    data: UNDOABLE,
  });

/** The key that undoes what the newest toast offers to; a text field keeps it for its own text. */
export const UndoKey = () => {
  const toasts = useSyncExternalStore(
    (onChange) => toast.subscribe(onChange),
    toast.toasts,
    toast.toasts
  );

  const newest = toasts.find(({ data }) => data === UNDOABLE);

  useHotkey(
    UNDO_KEY,
    (event) => {
      if (newest !== undefined) {
        newest.action?.onAction?.(event, { source: "keyboard" });
        toast.dismiss(newest.id);
      }
    },
    {
      enabled: newest !== undefined,
      ignoreInputs: true,
      meta: {
        group: m.mail_shortcuts_sort(),
        name: m.common_undo_notification(),
      },
    }
  );

  return null;
};

export const AppToaster = () => {
  const formatForDisplay = useFormatForDisplay();
  const { toastPosition } = usePreferences();
  const { value } = usePreference(toastPosition);

  return (
    <Toaster
      actionKey={({ data }) =>
        data === UNDOABLE ? formatForDisplay(UNDO_KEY) : null
      }
      {...TOAST_PLACES[value]}
    />
  );
};
