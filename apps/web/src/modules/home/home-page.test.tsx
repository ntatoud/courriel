import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { renderRoutes, stubApi, unreachable } from "#/lib/test-utils.tsx";
import { HomePage } from "#/modules/home/home-page.tsx";
import { PreferencesProvider } from "#/modules/preferences/preferences-provider.tsx";

const Page = () => (
  <PreferencesProvider>
    <HomePage />
  </PreferencesProvider>
);

describe(HomePage, () => {
  it("says the API answers", async () => {
    stubApi(() => ({ body: { status: "ok", uptimeMs: 1 }, status: 200 }));

    await renderRoutes({ "/": Page });

    await expect.element(page.getByText("The API answers.")).toBeVisible();
  });

  it("says the state of the API is not available offline", async () => {
    stubApi(() => unreachable);

    await renderRoutes({ "/": Page });

    await expect.element(page.getByText("Not available offline")).toBeVisible();
  });
});
