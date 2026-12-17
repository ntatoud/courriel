import { useParams } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Folder } from "@courriel/contracts/mail/folder";
import { SidebarProvider } from "@courriel/ui/sidebar";

import { bills, MAILBOX, me, stubMail } from "#/lib/test-mail.tsx";
import { renderRoutes } from "#/lib/test-utils.tsx";
import { AccountContext } from "#/modules/accounts/account-context.ts";
import { LabelsNav } from "#/modules/mail/labels-nav.tsx";

const LABELS = [new Folder(bills)];

const Labels = () => {
  const { folder = "inbox" } = useParams({ strict: false });

  return (
    <AccountContext value={me.address}>
      <SidebarProvider onOpenChange={vi.fn<() => void>()} open>
        <LabelsNav folder={folder} labels={LABELS} />
      </SidebarProvider>
    </AccountContext>
  );
};

const renderLabels = async (folder = "inbox") =>
  await renderRoutes(
    { "/mail/u/$account/$folder": Labels },
    { at: `${MAILBOX}/${encodeURIComponent(folder)}`, toasts: true }
  );

const name = page.getByRole("textbox", { name: "Name" });

const openMenu = async () => {
  await userEvent.click(
    page.getByRole("button", { name: `Actions for ${bills.name}` })
  );
};

describe("labels", () => {
  it("adds one", async () => {
    const sent = await stubMail();
    await renderLabels();

    await userEvent.click(page.getByRole("button", { name: "New label" }));
    await userEvent.fill(name, " Travel ");
    await userEvent.click(page.getByRole("button", { name: "Create" }));

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(sent).toMatchObject([
      { body: { name: "Travel" }, path: "/api/mail/labels" },
    ]);
  });

  it("renames the one on screen, and stays on it", async () => {
    const sent = await stubMail();
    const router = await renderLabels(bills.id);

    await openMenu();
    await userEvent.click(page.getByRole("menuitem", { name: "Rename" }));
    await expect.element(name).toHaveValue(bills.name);
    await userEvent.fill(name, "Bills");
    await userEvent.click(page.getByRole("button", { name: "Rename" }));

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(sent).toMatchObject([{ body: { name: bills.name, to: "Bills" } }]);
    expect(router.state.location.pathname).toContain("Bills");
    expect(router.state.location.pathname).not.toContain("Work");
  });

  it("tells a name Gmail refuses, next to it", async () => {
    await stubMail(() => ({ body: { _tag: "LabelRefused" }, status: 409 }));
    await renderLabels();

    await userEvent.click(page.getByRole("button", { name: "New label" }));
    await userEvent.fill(name, "Inbox");
    await userEvent.click(page.getByRole("button", { name: "Create" }));

    await expect
      .element(page.getByText(/Gmail refuses this name/u).first())
      .toBeVisible();
    await expect.element(name).toHaveValue("Inbox");
  });

  it("deletes one once confirmed, and leaves it", async () => {
    const sent = await stubMail();
    const router = await renderLabels(bills.id);

    await openMenu();
    await userEvent.click(
      page.getByRole("menuitem", { name: "Delete the label" })
    );
    await userEvent.click(
      page.getByRole("button", { name: "Delete the label" })
    );

    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`${MAILBOX}/inbox`);
    expect(sent).toMatchObject([
      { body: { name: bills.name }, path: "/api/mail/labels/delete" },
    ]);
  });
});
