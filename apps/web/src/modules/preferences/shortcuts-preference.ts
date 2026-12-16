import {
  createCookieStorage,
  createPreference,
} from "@courriel/ui/preferences";

/** Whether a single key acts: someone who dictates, or whose hand rests on the keys, sets them off unwillingly. */
export const createShortcutsPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-shortcuts",
    defaultValue: "on",
    storage: createCookieStorage("shortcuts", { cookie }),
    values: ["on", "off"],
  });
