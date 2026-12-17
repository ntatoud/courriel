import { app, nativeTheme, session } from "electron";
import type { Cookie } from "electron";

import { AGENTS_COOKIE } from "@courriel/contracts/agents";
import { cookieName, isLocale, locales } from "@courriel/i18n/runtime";

const COLOR_SCHEME_COOKIE = "color-scheme";

const COLOR_SCHEMES = ["system", "light", "dark"] as const;

const FOLLOWED = new Set([AGENTS_COOKIE, COLOR_SCHEME_COOKIE, cookieName]);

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
 * menus, the Language, given to `onLocale`, and whether agents are let in,
 * given to `onAgents`.
 */
export const followPreferences = async (
  origin: string,
  {
    onAgents,
    onLocale,
  }: {
    readonly onAgents: (areIn: boolean) => void;
    readonly onLocale: (locale: (typeof locales)[number]) => void;
  }
) => {
  const store = session.defaultSession.cookies;

  const follow = async () => {
    const cookies = await store.get({ url: origin });
    const scheme = valueOf(cookies, COLOR_SCHEME_COOKIE);

    nativeTheme.themeSource =
      COLOR_SCHEMES.find((each) => each === scheme) ?? "system";
    onLocale(localeIn(cookies));
    onAgents(valueOf(cookies, AGENTS_COOKIE) === "on");
  };

  store.on("changed", (_event, { name }) => {
    if (FOLLOWED.has(name)) {
      void follow();
      // WARNING: Chromium writes cookies every 30 s or so: a choice made just before a kill would be lost.
      void store.flushStore();
    }
  });
  await follow();
};
