import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { ListCard } from "@courriel/ui/list-card";

describe("the ListCard", () => {
  it("is a list of its rows", async () => {
    await render(
      <ListCard aria-label="Friends">
        <li>Ada</li>
        <li>Grace</li>
      </ListCard>
    );

    await expect
      .element(page.getByRole("list", { name: "Friends" }))
      .toBeVisible();
    expect(page.getByRole("listitem").elements()).toHaveLength(2);
  });

  it("draws another element in its place, given one", async () => {
    await render(
      <ListCard data-testid="card" render={<section />}>
        <p>Language</p>
      </ListCard>
    );

    await expect.element(page.getByTestId("card")).toBeVisible();
    expect(page.getByTestId("card").element().tagName).toBe("SECTION");
    expect(page.getByRole("list").elements()).toHaveLength(0);
  });
});
