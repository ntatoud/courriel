import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { MAILBOX, renderMail, stubMail } from "#/lib/test-mail.tsx";
import { MailShortcuts } from "#/modules/mail/mail-shortcuts.tsx";

const row = (name: RegExp) => page.getByRole("link", { name });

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
