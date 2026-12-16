import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { EmptyState } from "#/modules/app/empty-state.tsx";

describe(EmptyState, () => {
  it("shows its icon, title, description and action", async () => {
    await render(
      <EmptyState
        action={<button type="button">Add one</button>}
        description="Add your first one."
        icon={<svg data-testid="icon" />}
        title="Nothing here"
      />
    );

    await expect.element(page.getByTestId("icon")).toBeInTheDocument();
    await expect.element(page.getByText("Nothing here")).toBeVisible();
    await expect.element(page.getByText("Add your first one.")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Add one" }))
      .toBeVisible();
  });

  it("leaves out the action's row when it has none", async () => {
    const { container } = await render(
      <EmptyState
        description="Add your first one."
        icon={<svg />}
        title="Nothing here"
      />
    );

    await expect.element(page.getByText("Nothing here")).toBeVisible();
    expect(
      container.querySelector("[data-slot=empty-content]")
    ).not.toBeInTheDocument();
  });
});
