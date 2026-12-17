import { describe, expect, it } from "vite-plus/test";

import { formatDate, formatDateTime } from "#/format.ts";
import { paraglideMiddleware } from "#/paraglide/server.js";

const formattedIn = async (locale: string, format: () => string) => {
  let formatted = "";

  await paraglideMiddleware(
    new Request("https://courriel.localhost/", {
      headers: { cookie: `language=${locale}` },
    }),
    () => {
      formatted = format();

      return new Response();
    }
  );

  return formatted;
};

const date = new Date(Date.UTC(2026, 10, 30, 15, 4));

describe("the formats of the current Language", () => {
  it("write a date in each Language's words", async () => {
    await expect(
      formattedIn("en", () => formatDateTime(date))
    ).resolves.toContain("Nov 30, 2026");
    await expect(
      formattedIn("fr", () => formatDateTime(date))
    ).resolves.toContain("30 nov. 2026");
  });

  it("write a day without its time in each Language's words", async () => {
    await expect(formattedIn("en", () => formatDate(date))).resolves.toBe(
      "Nov 30, 2026"
    );
    await expect(formattedIn("fr", () => formatDate(date))).resolves.toBe(
      "30 nov. 2026"
    );
  });
});
