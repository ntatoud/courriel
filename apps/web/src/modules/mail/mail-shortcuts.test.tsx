import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MAILBOX, renderMail, stubMail } from "#/lib/test-mail.tsx";
import { MailShortcuts } from "#/modules/mail/mail-shortcuts.tsx";

const row = (name: RegExp) => page.getByRole("link", { name });

const sendJ = (type: "keydown" | "keyup", repeat = false) => {
  document.body.dispatchEvent(
    new KeyboardEvent(type, { bubbles: true, key: "j", repeat })
  );
};

describe(MailShortcuts, () => {
  it("goes down the list with J, trashes with # and brings back with Z", async () => {
    const sent = await stubMail();
    const router = await renderMail();
    await expect.element(row(/Invoice/u)).toBeVisible();

    await userEvent.keyboard("jj");
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${MAILBOX}/inbox/2`);

    await userEvent.keyboard("#");
    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${MAILBOX}/inbox/3`);

    await userEvent.keyboard("z");
    await expect.element(row(/Lunch/u)).toBeVisible();
    await expect
      .poll(() => sent.map(({ body }) => body))
      .toContainEqual({
        action: { _tag: "Restore", folders: ["inbox"] },
        folder: "trash",
        ids: ["2"],
      });
  });

  it("scrolls the list to keep in sight the conversation J and K open", async () => {
    await stubMail();
    await page.viewport(800, 320);
    const router = await renderMail();
    await expect.element(row(/Invoice/u)).toBeVisible();

    await userEvent.keyboard("jjj");
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${MAILBOX}/inbox/3`);
    await expect.element(row(/Photos/u)).toBeInViewport({ ratio: 1 });

    await userEvent.keyboard("kk");
    await expect.element(row(/Invoice/u)).toBeInViewport({ ratio: 1 });
  });

  it("steps again on a held J only once the last step is drawn", async () => {
    await stubMail();
    const router = await renderMail(`${MAILBOX}/inbox/1`);
    await expect.element(row(/Invoice/u)).toBeVisible();
    const navigate = vi.spyOn(router, "navigate");

    sendJ("keydown");
    sendJ("keydown", true);
    expect(navigate).toHaveBeenCalledOnce();
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${MAILBOX}/inbox/2`);

    await expect
      .poll(() => {
        sendJ("keydown", true);

        return router.state.location.pathname;
      })
      .toBe(`${MAILBOX}/inbox/3`);
    sendJ("keyup");
  });

  it("stays on an open conversation the list does not hold, rather than jump to the first", async () => {
    await stubMail();
    const router = await renderMail(`${MAILBOX}/inbox/900`);
    await expect.element(row(/Invoice/u)).toBeVisible();
    const navigate = vi.spyOn(router, "navigate");

    await userEvent.keyboard("jk");

    expect(navigate).not.toHaveBeenCalled();
  });

  it("keeps the selection while J opens the next unread conversation and X adds it", async () => {
    await stubMail();
    const router = await renderMail();
    await expect.element(row(/Invoice/u)).toBeVisible();

    const openAndSelect = async (id: string) => {
      await userEvent.keyboard("j");
      await expect
        .poll(() => router.state.location.pathname)
        .toBe(`${MAILBOX}/inbox/${id}`);
      await userEvent.keyboard("x");
    };

    await openAndSelect("1");
    await openAndSelect("2");
    await openAndSelect("3");

    await expect
      .element(page.getByRole("status", { name: "3 selected" }))
      .toBeVisible();
  });

  it("takes back what the toast offers to with Ctrl or Cmd and Z, outside a text field", async () => {
    await stubMail();
    await renderMail(`${MAILBOX}/inbox/2`);
    await expect.element(row(/Lunch/u)).toBeVisible();
    await userEvent.keyboard("#");
    await expect.element(row(/Lunch/u)).not.toBeInTheDocument();
    await expect.element(page.getByText(/^(?:⌘|Ctrl\+)\s?Z$/u)).toBeVisible();

    const undo = page.getByRole("button", { name: "Undo" });
    await userEvent.keyboard("/");
    await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");
    await expect.element(undo).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await userEvent.click(page.getByRole("main"));
    await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");

    await expect.element(row(/Lunch/u)).toBeVisible();
    await expect.element(undo).not.toBeInTheDocument();
  });

  it("acts on the selection rather than on the open conversation", async () => {
    const sent = await stubMail();
    await renderMail(`${MAILBOX}/inbox/1`);
    await userEvent.hover(row(/Photos/u));
    await userEvent.click(
      page.getByRole("checkbox", { name: "Select the conversation" }).last()
    );

    await userEvent.keyboard("e");

    await expect.element(row(/Photos/u)).not.toBeInTheDocument();
    await expect
      .poll(() => sent.map(({ body }) => body))
      .toContainEqual({
        action: { _tag: "File", add: [], remove: ["inbox"] },
        folder: "inbox",
        ids: ["3"],
      });
  });

  it("lists the keys on ?, which leave the mail behind alone", async () => {
    const sent = await stubMail();
    await renderMail();
    await expect.element(row(/Invoice/u)).toBeVisible();
    await userEvent.keyboard("j");
    await expect.element(row(/Unread.*Invoice/u)).not.toBeInTheDocument();

    await userEvent.keyboard("?");
    await expect
      .element(page.getByRole("dialog", { name: "Keyboard shortcuts" }))
      .toBeVisible();
    await expect.element(page.getByText("Go to Drafts")).toBeVisible();

    await userEvent.keyboard("e");

    expect(sent.map(({ body }) => body)).toStrictEqual([
      { action: { _tag: "MarkRead", read: true }, folder: "inbox", ids: ["1"] },
    ]);
  });
});
