import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { serveApp } from "#/serve-app.ts";

const ORIGIN = "https://courriel.localhost";

let root = "";
const stored: string[] = [];

const answer = async (url: string, init?: RequestInit) => {
  const serve = serveApp({
    clientDirectory: path.join(root, "client"),
    cookies: async () => await Promise.resolve("language=fr"),
    languages: () => ["fr-FR", "en-US"],
    loadServer: async () =>
      await Promise.resolve({
        fetch: async (request: Request) =>
          Response.json(
            {
              body: await request.text(),
              cookie: request.headers.get("cookie"),
              language: request.headers.get("accept-language"),
              method: request.method,
            },
            request.method === "POST"
              ? { headers: { "set-cookie": "account=ada; HttpOnly" } }
              : {}
          ),
      }),
    storeCookies: async (headers) => {
      stored.push(...headers);
      await Promise.resolve();
    },
  });

  return await serve(new Request(`${ORIGIN}${url}`, init));
};

describe(serveApp, () => {
  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), "courriel-"));
    await mkdir(path.join(root, "client/assets"), { recursive: true });
    await writeFile(path.join(root, "client/assets/app.js"), "let a;");
    await writeFile(path.join(root, "secret.txt"), "secret");
  });

  afterAll(async () => {
    await rm(root, { recursive: true });
  });

  it("serves a file of the client build with its type", async () => {
    const response = await answer("/assets/app.js");

    expect(response.headers.get("content-type")).toContain("javascript");
    await expect(response.text()).resolves.toBe("let a;");
  });

  it("hands anything else to the web server, with the cookies and languages Chromium leaves out", async () => {
    const response = await answer("/api/items", {
      body: "new",
      method: "POST",
    });

    await expect(response.json()).resolves.toStrictEqual({
      body: "new",
      cookie: "language=fr",
      language: "fr-FR,en-US",
      method: "POST",
    });
  });

  it("stores the cookies an answer sets, which Chromium ignores", async () => {
    stored.length = 0;

    await answer("/api/items", { method: "POST" });

    expect(stored).toStrictEqual(["account=ada; HttpOnly"]);
  });

  it.each(["/..%2fsecret.txt", "/assets/..%2f..%2fsecret.txt"])(
    "never serves a file outside the client build: %s",
    async (url) => {
      const response = await answer(url);

      await expect(response.text()).resolves.not.toBe("secret");
    }
  );

  it("refuses a malformed path", async () => {
    const response = await answer("/%E0%A4%A");

    expect(response.status).toBe(400);
  });
});
