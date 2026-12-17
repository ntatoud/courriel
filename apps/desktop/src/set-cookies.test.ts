import { describe, expect, it } from "vite-plus/test";

import { cookieChanges } from "#/set-cookies.ts";

const URL = "https://courriel.localhost";

describe(cookieChanges, () => {
  it("keeps a secret cookie out of the page's reach, its value still encoded", () => {
    const [change] = cookieChanges(URL, [
      "account=%7B%22a%22%3A1%7D; Max-Age=3600; Path=/; HttpOnly; Secure; SameSite=Strict",
    ]);

    expect(change?.details).toMatchObject({
      httpOnly: true,
      name: "account",
      sameSite: "strict",
      secure: true,
      value: "%7B%22a%22%3A1%7D",
    });
    expect(change?.details?.expirationDate).toBeGreaterThan(Date.now() / 1000);
  });

  it("removes a cookie the server expires, and keeps the one set in the same answer", () => {
    expect(
      cookieChanges(URL, [
        "account=; Max-Age=0; Path=/; HttpOnly",
        "account.YWRh=ada; Max-Age=3600; Path=/; HttpOnly",
      ])
    ).toMatchObject([
      { details: null, name: "account" },
      { details: { name: "account.YWRh", value: "ada" }, name: "account.YWRh" },
    ]);
  });
});
