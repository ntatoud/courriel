import { ACCENTS, CORNERS } from "@courriel/brand/presets";
import {
  createCookieStorage,
  createPreference,
} from "@courriel/ui/preferences";

export const createAccentPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-accent",
    defaultValue: "neutral",
    global: true,
    storage: createCookieStorage("accent", { cookie }),
    values: ACCENTS,
  });

export const createCornersPreference = (cookie: string | null) =>
  createPreference({
    attribute: "data-corners",
    defaultValue: "rounded",
    global: true,
    storage: createCookieStorage("corners", { cookie }),
    values: CORNERS,
  });
