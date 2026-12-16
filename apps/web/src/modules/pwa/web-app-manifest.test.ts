import { existsSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { BACKGROUND_COLOR } from "@courriel/brand/background-color";

import { webAppManifest } from "#/modules/pwa/web-app-manifest.ts";

const manifestFor = (headers: Record<string, string> = {}) =>
  webAppManifest(
    new Request("https://courriel.test/manifest.webmanifest", { headers })
  );

describe("the manifest", () => {
  const manifest = manifestFor();

  it("lists only icons that public/ serves", () => {
    const missing = manifest.icons.filter(
      ({ src }) =>
        !existsSync(new URL(`../../../public${src}`, import.meta.url))
    );

    expect(missing).toStrictEqual([]);
  });

  it("has the 192 and 512 pixel icons browsers require to install the app, and a maskable one", () => {
    const sizes = manifest.icons.map(({ sizes: size }) => size);

    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    expect(manifest.icons).toContainEqual(
      expect.objectContaining({ purpose: "maskable" })
    );
  });

  it.each([
    ["a dark device", { "sec-ch-prefers-color-scheme": "dark" }, "dark"],
    ["a light device", { "sec-ch-prefers-color-scheme": "light" }, "light"],
    ["an unknown device", {}, "light"],
    [
      "a light device with the Dark Color scheme",
      { cookie: "color-scheme=dark", "sec-ch-prefers-color-scheme": "light" },
      "light",
    ],
  ] as const)(
    "paints the installed app's bars for %s",
    (_, headers, scheme) => {
      expect(manifestFor(headers)).toMatchObject({
        background_color: BACKGROUND_COLOR[scheme],
        theme_color: BACKGROUND_COLOR[scheme],
        user_preferences: {
          color_scheme_dark: {
            background_color: BACKGROUND_COLOR.dark,
            theme_color: BACKGROUND_COLOR.dark,
          },
        },
      });
    }
  );
});
