import { checkPattern } from "@ui-sdk/core/testing";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@courriel/ui/tabs";

const Example = () => (
  <Tabs defaultValue="first">
    <TabsList aria-label="Sections">
      <TabsTab value="first">First</TabsTab>
      <TabsTab value="history">History</TabsTab>
    </TabsList>
    <TabsPanel value="first">A bike</TabsPanel>
    <TabsPanel value="history">A book</TabsPanel>
  </Tabs>
);

describe("the Tabs", () => {
  it("follows the tabs pattern", async () => {
    expect.hasAssertions();

    const screen = await render(<Example />);

    await expect(
      checkPattern(screen.container, "tabs")
    ).resolves.toBeUndefined();
  });

  it("shows the panel of the tab chosen by a click or an arrow key", async () => {
    expect.hasAssertions();

    await render(<Example />);

    await expect
      .element(page.getByRole("tabpanel"))
      .toHaveTextContent("A bike");

    await page.getByRole("tab", { name: "History" }).click();
    await expect
      .element(page.getByRole("tabpanel"))
      .toHaveTextContent("A book");

    await userEvent.keyboard("{ArrowLeft}");
    await expect
      .element(page.getByRole("tab", { name: "First" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(page.getByRole("tabpanel"))
      .toHaveTextContent("A bike");
  });
});
