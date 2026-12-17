import { Fragment, createContext, use, useState } from "react";
import type { ReactNode } from "react";

import { getLocale } from "@courriel/i18n/runtime";
import { Preferences, usePreference } from "@courriel/ui/preferences";

import { createCategoryPreferences } from "#/modules/preferences/category-preferences.ts";
import { createColorSchemePreference } from "#/modules/preferences/color-scheme-preference.ts";
import { createLanguagePreference } from "#/modules/preferences/language-preference.ts";
import {
  createAccentPreference,
  createCornersPreference,
} from "#/modules/preferences/look-preferences.ts";
import { createShortcutsPreference } from "#/modules/preferences/shortcuts-preference.ts";
import {
  createAgentsPreference,
  createNotificationsPreference,
  createRemoteImagesPreference,
  createSenderPicturesPreference,
  createSidebarPreference,
} from "#/modules/preferences/switch-preferences.ts";
import { createToastPositionPreference } from "#/modules/preferences/toast-position-preference.ts";

const createAppPreferences = (cookie: string | null) => ({
  accent: createAccentPreference(cookie),
  agents: createAgentsPreference(cookie),
  categories: createCategoryPreferences(cookie),
  colorScheme: createColorSchemePreference(cookie),
  corners: createCornersPreference(cookie),
  language: createLanguagePreference(getLocale()),
  notifications: createNotificationsPreference(cookie),
  remoteImages: createRemoteImagesPreference(cookie),
  senderPictures: createSenderPicturesPreference(cookie),
  shortcuts: createShortcutsPreference(cookie),
  sidebar: createSidebarPreference(cookie),
  toastPosition: createToastPositionPreference(cookie),
});

type AppPreferences = ReturnType<typeof createAppPreferences>;

const PreferencesContext = createContext<AppPreferences | null>(null);

/** The app's Preferences, kept in cookies so the server renders them; one set per request. */
export const PreferencesProvider = ({
  children,
  cookie = null,
}: {
  readonly children: ReactNode;
  readonly cookie?: string | null;
}) => {
  // oxlint-disable-next-line react/hook-use-state -- never set again, so no setter: ui-sdk's way to keep a request's Preferences its own
  const [preferences] = useState(() => createAppPreferences(cookie));
  const { categories, ...others } = preferences;
  const { value: language } = usePreference(preferences.language);

  // WARNING: the key remounts the app on a new Language, messages are read at render time and the Compiler memoizes them.
  return (
    <PreferencesContext value={preferences}>
      <Preferences
        preferences={[...Object.values(others), ...Object.values(categories)]}
      >
        <Fragment key={language}>{children}</Fragment>
      </Preferences>
    </PreferencesContext>
  );
};

export const usePreferences = () => {
  const preferences = use(PreferencesContext);

  if (preferences === null) {
    throw new Error("usePreferences is used outside a PreferencesProvider.");
  }

  return preferences;
};
