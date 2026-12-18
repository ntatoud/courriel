import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import { renderMail, stubMail } from "#/lib/test-mail.tsx";
import { heldBack, stubApi } from "#/lib/test-utils.tsx";
import { keepMail } from "#/modules/offline/kept-mail.ts";

const row = (name: RegExp) => page.getByRole("link", { name });

const KEPT_QUERIES = 3;

describe(keepMail, () => {
  it("opens on the mail of the last visit while Gmail has yet to answer", async () => {
    const device = `kept-mail-${crypto.randomUUID()}`;
    await stubMail();
    const before = new QueryClient();
    await keepMail(before, device);
    await renderMail(undefined, { client: before });
    await expect.element(row(/Invoice/u)).toBeVisible();

    await expect
      .poll(async () => {
        const probe = new QueryClient();
        await keepMail(probe, device);

        return probe.getQueryCache().getAll().length;
      })
      .toBeGreaterThanOrEqual(KEPT_QUERIES);
    await cleanup();

    const gmail = heldBack();

    stubApi(async () => {
      await gmail.until;

      return { status: 500 };
    });

    const after = new QueryClient();
    await keepMail(after, device);
    await renderMail(undefined, { client: after });

    await expect.element(row(/Invoice/u)).toBeVisible();
  });
});
