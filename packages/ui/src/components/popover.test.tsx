import { checkPattern } from "@ui-sdk/core/testing";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { Button } from "@courriel/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@courriel/ui/popover";

function trigger() {
  return page.getByRole("button", { name: "Share" });
}

function popover() {
  return page.getByRole("dialog", { name: "Share the board" });
}

async function open() {
  await render(
    <>
      <Popover>
        <PopoverTrigger render={<Button />}>Share</PopoverTrigger>
        <PopoverContent>
          <PopoverTitle>Share the board</PopoverTitle>
        </PopoverContent>
      </Popover>
      <Button>Next</Button>
    </>
  );

  await trigger().click();
  await expect.element(popover()).toBeVisible();
}

describe("the Popover", () => {
  it("is a dialog named by its title", async () => {
    expect.hasAssertions();

    await open();

    await checkPattern(popover().element(), "dialog");
  });

  it("closes on Escape and gives the focus back to its trigger", async () => {
    expect.hasAssertions();

    await open();

    await userEvent.keyboard("{Escape}");

    await expect.element(popover()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });
});
