import { describe, expect, it } from "vite-plus/test";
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
});
