import { BACKGROUND_COLOR } from "@courriel/brand/background-color";
import { m } from "@courriel/i18n/messages";
import { getLocale } from "@courriel/i18n/runtime";

/**
 * Android reads its colors only at install and on Chrome updates, and stable
 * Chrome ignores `user_preferences`, so they follow the request's
 * `Sec-CH-Prefers-Color-Scheme` (light without it), never the in-app scheme.
 */
export const webAppManifest = (request: Request) => {
  const color =
    BACKGROUND_COLOR[
      request.headers.get("sec-ch-prefers-color-scheme") === "dark"
        ? "dark"
        : "light"
    ];

  return {
    background_color: color,
    description: m.app_description(),
    dir: "ltr",
    display: "standalone",
    icons: [
      { sizes: "any", src: "/icons/icon.svg", type: "image/svg+xml" },
      { sizes: "192x192", src: "/icons/icon-192.png", type: "image/png" },
      { sizes: "512x512", src: "/icons/icon-512.png", type: "image/png" },
      {
        purpose: "maskable",
        sizes: "512x512",
        src: "/icons/icon-maskable-512.png",
        type: "image/png",
      },
    ],
    id: "/",
    lang: getLocale(),
    name: m.common_app_name(),
    scope: "/",
    short_name: m.common_app_name(),
    start_url: "/",
    theme_color: color,
    user_preferences: {
      color_scheme_dark: {
        background_color: BACKGROUND_COLOR.dark,
        theme_color: BACKGROUND_COLOR.dark,
      },
    },
  };
};
