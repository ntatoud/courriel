import {
  createCookieStorage,
  createPreference,
} from "@courriel/ui/preferences";

const TOAST_POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;

export type ToastPosition = (typeof TOAST_POSITIONS)[number];

export const TOAST_PLACES = {
  "bottom-center": { align: "center", side: "bottom" },
  "bottom-left": { align: "start", side: "bottom" },
  "bottom-right": { align: "end", side: "bottom" },
  "top-center": { align: "center", side: "top" },
  "top-left": { align: "start", side: "top" },
  "top-right": { align: "end", side: "top" },
} as const;

export const createToastPositionPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-toast-position",
    defaultValue: "bottom-left",
    storage: createCookieStorage("toast-position", { cookie }),
    values: TOAST_POSITIONS,
  });
