import { describe, expect, it } from "vite-plus/test";

import { pageTitle } from "#/modules/app/page-title.ts";

describe(pageTitle, () => {
  it("is the app's name alone without a segment", () => {
    expect(pageTitle()).toBe("Courriel");
  });

  it("names the page first, then the pages that lead to it, then the app", () => {
    expect(pageTitle("Alice", "People")).toBe("Alice | People | Courriel");
  });

  it("drops a blank segment", () => {
    expect(pageTitle("Users", " ", "", undefined, "Admin")).toBe(
      "Users | Admin | Courriel"
    );
  });
});
