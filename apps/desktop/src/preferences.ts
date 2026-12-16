import { app, nativeTheme, session } from "electron";
import type { Cookie } from "electron";

import { cookieName, isLocale, locales } from "@courriel/i18n/runtime";

const COLOR_SCHEME_COOKIE = "color-scheme";

const COLOR_SCHEMES = ["system", "light", "dark"] as const;

const systemLocale = () =>
  app
    .getPreferredSystemLanguages()
    .map((language) => language.split("-")[0])
    .find((language) => isLocale(language)) ?? locales[0];

const valueOf = (cookies: readonly Cookie[], name: string) =>
  cookies.find((cookie) => cookie.name === name)?.value;

const localeIn = (cookies: readonly Cookie[]) => {
  const chosen = valueOf(cookies, cookieName);

  return isLocale(chosen) ? chosen : systemLocale();
};

/**
 * Has the parts of the app outside the page follow the Preferences the page
 * keeps in the cookies of `origin`: the Color scheme of the title bar and the
 * menus, and the Language, given to `onLocale`.
 */
export const followPreferences = async (
  origin: string,
  onLocale: (locale: (typeof locales)[number]) => void
) => {
  const store = session.defaultSession.cookies;

  const follow = async () => {
    const cookies = await store.get({ url: origin });
    const scheme = valueOf(cookies, COLOR_SCHEME_COOKIE);

    nativeTheme.themeSource =
      COLOR_SCHEMES.find((each) => each === scheme) ?? "system";
    onLocale(localeIn(cookies));
  };

  store.on("changed", (_event, { name }) => {
    if (name === cookieName || name === COLOR_SCHEME_COOKIE) {
      void follow();
      // WARNING: Chromium writes cookies every 30 s or so: a choice made just before a kill would be lost.
      void store.flushStore();
    }
  });
  await follow();
};
