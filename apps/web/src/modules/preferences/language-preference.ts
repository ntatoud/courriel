import { cookieName, locales } from "@courriel/i18n/runtime";
import type { Locale } from "@courriel/i18n/runtime";
import {
  createCookieStorage,
  createPreference,
} from "@courriel/ui/preferences";

/**
 * The Language, a Preference kept in the cookie Paraglide reads (`cookieName`): the Preference writes it, Paraglide
 * only reads it. It starts at `current`, the Language Paraglide resolved for this request or page.
 */
export const createLanguagePreference = (current: Locale) =>
  createPreference({
    attribute: "data-language",
    defaultValue: current,
    storage: createCookieStorage(cookieName),
    values: locales,
  });
