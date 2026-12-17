import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import { renderMail, stubMail } from "#/lib/test-mail.tsx";
import { MailSidebar } from "#/modules/mail/mail-sidebar.tsx";

const button = (name: string) =>
  page.getByRole("button", { exact: true, name }).first();

const collapse = button("Collapse the sidebar");
const expand = button("Expand the sidebar");
const modB = "{ControlOrMeta>}b{/ControlOrMeta}";

describe(MailSidebar, () => {
  it("stays collapsed over a reload, each folder named, then expands", async () => {
    await stubMail();
    await renderMail();

    await userEvent.click(collapse);
    await expect.element(expand).toBeVisible();

    await cleanup();
    await renderMail();

    await expect.element(expand).toBeVisible();
    await expect
      .element(page.getByRole("link", { exact: true, name: "Inbox 1 unread" }))
      .toBeVisible();

    await userEvent.click(expand);
    await expect.element(collapse).toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Bills" }))
      .toBeVisible();
  });

  it("expands again from beside the buttons of the window, over the list", async () => {
    const { style } = document.documentElement;
    style.setProperty("--window-buttons-width", "76px");
    onTestFinished(() => {
      style.removeProperty("--window-buttons-width");
    });
    await stubMail();
    await renderMail();

    await userEvent.click(collapse);
    await userEvent.click(expand);

    await expect.element(collapse).toBeVisible();
  });

  it("opens a label from the menu that stands for them when collapsed", async () => {
    await stubMail();
    const router = await renderMail();
    await userEvent.click(collapse);

    await userEvent.click(button("Labels"));
    await userEvent.click(page.getByRole("menuitem", { name: "Work/Bills" }));

    await expect
      .poll(() => router.state.location.pathname)
      .toContain("Work%2FBills");
  });

  it("opens in full on a phone, even once collapsed, and does not collapse there", async () => {
    await stubMail();
    await renderMail();
    await userEvent.click(collapse);
    await expect.element(expand).toBeVisible();

    await page.viewport(390, 800);
    await userEvent.click(button("Open the folders"));
    const drawer = page.getByRole("dialog", { name: "Folders" });

    await expect
      .element(drawer.getByRole("link", { name: "Bills" }))
      .toBeVisible();
    expect(
      drawer.getByRole("button", { name: /the sidebar$/u }).elements()
    ).toStrictEqual([]);
    expect(drawer.getByRole("separator").elements()).toStrictEqual([]);
  });

  it("turns on Mod+B once however long it is held, and leaves it to the message being written", async () => {
    await stubMail();
    await renderMail();
    await expect.element(collapse).toBeVisible();

    await userEvent.keyboard("{ControlOrMeta>}{b>2/}{/ControlOrMeta}");
    await expect.element(expand).toBeVisible();
    await userEvent.keyboard(modB);
    await expect.element(collapse).toBeVisible();

    await userEvent.click(button("New message"));
    await userEvent.click(
      page.getByRole("textbox", { exact: true, name: "Message" })
    );
    await userEvent.keyboard(`${modB}Hi`);

    await expect
      .element(page.getByText("Hi"))
      .toHaveProperty("tagName", "STRONG");
    await expect.element(collapse).toBeVisible();
  });

  it.each([
    { end: 400, name: "Resize the sidebar", start: 240 },
    { end: 512, name: "Resize the list", start: 384 },
  ])(
    "takes the width given to its edge, and keeps it: $name",
    async ({ end, name, start }) => {
      await stubMail();
      await renderMail();
      const edge = page.getByRole("separator", { name });
      const width = () => edge.element().parentElement?.offsetWidth;
      await expect.poll(width).toBe(start);

      edge.element().focus();
      await userEvent.keyboard("{ArrowRight}");
      await expect.poll(width).toBe(start + 16);

      await cleanup();
      await renderMail();
      await expect.poll(width).toBe(start + 16);

      edge.element().focus();
      await userEvent.keyboard("{End}");
      await expect.poll(width).toBeGreaterThan(start + 16);
      expect(width()).toBeLessThanOrEqual(end);
    }
  );
});
