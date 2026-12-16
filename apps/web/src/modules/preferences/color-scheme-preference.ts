import {
  createColorScheme,
  createCookieStorage,
} from "@courriel/ui/preferences";

/**
 * The Color scheme: System, Light or Dark, on `<html>` as `data-color-scheme`, which `@courriel/ui/globals.css` maps
 * to the theme. Kept in a cookie: on the server, `cookie` is the request's `Cookie` header, so it renders the choice.
 */
export const createColorSchemePreference = (cookie: string | null) =>
  createColorScheme({
    global: true,
    storage: createCookieStorage("color-scheme", { cookie }),
  });
