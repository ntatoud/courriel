import { checkPattern } from "@ui-sdk/core/testing";
import { useState } from "react";
import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import {
  Combobox,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxItem,
  ComboboxList,
} from "@courriel/ui/combobox";

const fruits = ["Apple", "Banana", "Cherry"];

function Fruit(
  props: Readonly<{
    disabled?: boolean;
    options?: readonly string[];
  }>
) {
  const [value, setValue] = useState<string | null>(null);

  const items = (props.options ?? fruits).map((fruit) => (
    <ComboboxItem key={fruit} value={fruit}>
      {fruit}
    </ComboboxItem>
  ));

  return (
    <Combobox value={value} onValueChange={setValue}>
      <ComboboxChips>
        <ComboboxChipsInput aria-label="Fruit" disabled={props.disabled} />
      </ComboboxChips>
      <ComboboxContent>
        <ComboboxList>{items}</ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

function input() {
  return page.getByRole("combobox", { name: "Fruit" });
}

describe("the Combobox, its options", () => {
  it("follows the combobox pattern", async () => {
    expect.hasAssertions();

    const screen = await render(<Fruit />);

    await expect(
      checkPattern(screen.container, "combobox")
    ).resolves.toBeUndefined();
  });

  it("filters its options as one types", async () => {
    expect.hasAssertions();

    await render(<Fruit />);

    await userEvent.type(input(), "an");
    await expect
      .element(page.getByRole("option", { name: "Banana" }))
      .toBeVisible();
    expect(page.getByRole("option").elements()).toHaveLength(1);
  });

  it("scrolls a list longer than its popup down to the last option", async () => {
    expect.hasAssertions();

    const many = Array.from(
      { length: 100 },
      (_item, index) => `Fruit ${index + 1}`
    );

    await render(<Fruit options={many} />);

    await userEvent.type(input(), "Fruit");
    const listbox = page.getByRole("listbox").element();
    listbox.scrollTop = listbox.scrollHeight;

    await expect
      .element(page.getByRole("option", { name: "Fruit 100" }))
      .toBeInViewport();
  });

  it("once disabled, disables its input", async () => {
    expect.hasAssertions();

    await render(<Fruit disabled />);

    await expect.element(input()).toBeDisabled();
  });
});
