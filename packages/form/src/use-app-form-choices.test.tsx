import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { render } from "vitest-browser-react";

import { ColorForm, OptionalColorForm } from "#/test/color-form.tsx";

describe("field.Select", () => {
  it("opens a list as wide as its control, not as the page", async () => {
    expect.hasAssertions();

    await page.viewport(1280, 800);
    await render(<ColorForm />);
    const select = page.getByRole("combobox", { name: "Color" });

    await select.click();
    const listbox = page.getByRole("listbox");
    await expect.element(listbox).toBeVisible();

    await expect
      .poll(() => listbox.element().getBoundingClientRect().width)
      .toBe(select.element().getBoundingClientRect().width);
  });

  it("is named by its label, and focused and described by its error after a submit that fails", async () => {
    expect.hasAssertions();

    const submitted: string[] = [];
    await render(
      <ColorForm
        onSubmit={(color) => {
          submitted.push(color);
        }}
      />
    );
    const select = page.getByRole("combobox", { name: "Color" });

    await page.getByRole("button", { name: "Save" }).click();

    await expect.element(select).toHaveFocus();
    await expect.element(select).toHaveAttribute("aria-invalid", "true");
    await expect.element(select).toHaveAccessibleDescription("Choose a color");
    expect(submitted).toStrictEqual([]);

    await select.click();
    await page.getByRole("option", { name: "Blue" }).click();

    await expect.poll(() => select.element().textContent).toContain("Blue");
    await expect.element(select).toBeValid();
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(() => submitted).toEqual(["blue"]);
  });
});

describe("field.Select, when it stays quiet or empties", () => {
  it("stays quiet when its list is closed without a choice, before any submit", async () => {
    expect.hasAssertions();

    await render(<ColorForm />);
    const select = page.getByRole("combobox", { name: "Color" });

    await select.click();
    await userEvent.keyboard("{Escape}");

    await expect.element(select).not.toHaveAttribute("aria-invalid", "true");
    await expect.element(select).toHaveAccessibleDescription("Your favorite.");
  });

  it("empties a field that may stay empty with its none option", async () => {
    expect.hasAssertions();

    const submitted: (string | null)[] = [];
    await render(
      <OptionalColorForm
        initial="blue"
        onSubmit={(color) => {
          submitted.push(color);
        }}
      />
    );
    const select = page.getByRole("combobox", { name: "Color" });

    await select.click();
    await page.getByRole("option", { name: "No color" }).click();
    await page.getByRole("button", { name: "Save" }).click();

    await expect.poll(() => submitted).toEqual([null]);
  });
});
