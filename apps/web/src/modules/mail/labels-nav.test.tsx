import { onlineManager } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import { Folder, labelFolder } from "@courriel/contracts/mail/folder";
import { SidebarProvider } from "@courriel/ui/sidebar";

import { bills, MAILBOX, me, stubMail } from "#/lib/test-mail.tsx";
import {
  fillStorage,
  renderRoutes,
  stubApi,
  unreachable,
} from "#/lib/test-utils.tsx";
import { AccountContext } from "#/modules/accounts/account-context.ts";
import { filtersOf, keepFilter } from "#/modules/filters/kept-filters.ts";
import { LabelsNav } from "#/modules/mail/labels-nav.tsx";
import { usePanelWidth } from "#/modules/preferences/panel-width.ts";

const named = (path: string) =>
  new Folder({ ...bills, id: labelFolder(path), name: path });

const LABELS = [
  named("Office"),
  named("Office/Bills"),
  named("Work"),
  named(bills.name),
];

const Labels = () => {
  const { folder = "inbox" } = useParams({ strict: false });

  return (
    <AccountContext value={me.address}>
      <SidebarProvider
        onOpenChange={vi.fn<() => void>()}
        open
        size={usePanelWidth("sidebar")}
      >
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

const openMenu = async (label = bills.name) => {
  await userEvent.click(
    page.getByRole("button", { exact: true, name: `Actions for ${label}` })
  );
};

const choice = (color: string) =>
  page.getByRole("menuitemradio", { exact: true, name: color });

const openColors = async (label: string) => {
  await openMenu(label);
  await userEvent.click(page.getByRole("menuitem", { name: "Color" }));
};

const color = async (label: string, chosen: string) => {
  await openColors(label);
  await userEvent.click(choice(chosen));
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
};

const colorOf = async (label: string) => {
  await openColors(label);

  const checked = page.getByRole("menuitemradio", { checked: true });
  await expect.element(checked).toBeVisible();
  const { textContent } = checked.element();

  await userEvent.keyboard("{Escape}{Escape}");
  await expect.element(page.getByRole("menu")).not.toBeInTheDocument();

  return textContent;
};

const iconOf = (label: string) => {
  const icon = page
    .getByRole("button", { exact: true, name: `Actions for ${label}` })
    .element()
    .closest("li")
    ?.querySelector("a svg");

  return icon ? getComputedStyle(icon).fill : null;
};

const rename = async (from: string, to: string) => {
  await openMenu(from);
  await userEvent.click(page.getByRole("menuitem", { name: "Rename" }));
  await userEvent.fill(name, to);
  await userEvent.click(page.getByRole("button", { name: "Rename" }));
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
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

const filterOf = (label: string) => ({
  email: me.address,
  filter: {
    from: "grace",
    keepsInbox: false,
    label,
    subject: null,
    to: null,
  },
  id: label,
});

const labelsFiled = () =>
  filtersOf(me.address).map(({ filter }) => filter.label);

describe("filters of a label", () => {
  it("follow it when it is renamed, and go when it is deleted", async () => {
    await stubMail();
    await renderLabels();

    for (const label of ["Office", "Work", bills.name]) {
      keepFilter(filterOf(label));
    }

    await rename("Work", "Job");
    expect(labelsFiled()).toStrictEqual(["Office", "Job", "Job/Bills"]);

    await openMenu("Office");
    await userEvent.click(
      page.getByRole("menuitem", { name: "Delete the label" })
    );
    await userEvent.click(
      page.getByRole("button", { name: "Delete the label" })
    );
    await expect.poll(labelsFiled).toStrictEqual(["Job", "Job/Bills"]);
  });
});

describe("label colors", () => {
  it("takes one with no server to reach, keeps it over a reload, and gives it back", async () => {
    stubApi(() => unreachable);
    await renderLabels();
    const plain = iconOf("Work");

    await color("Work", "Red");
    expect(iconOf("Work")).not.toBe(plain);

    await cleanup();
    await renderLabels();
    await expect(colorOf("Work")).resolves.toBe("Red");

    await color("Work", "No color");
    expect(iconOf("Work")).toBe(plain);
  });

  it("colors the labels under a label, but those with their own", async () => {
    await stubMail();
    await renderLabels();

    await color("Work", "Red");
    expect(iconOf("Work/Bills")).toBe(iconOf("Work"));
    expect(iconOf("Office/Bills")).not.toBe(iconOf("Work"));

    await color("Work/Bills", "Blue");
    expect(iconOf("Work/Bills")).not.toBe(iconOf("Work"));

    await color("Work/Bills", "Same as Work");
    expect(iconOf("Work/Bills")).toBe(iconOf("Work"));
  });

  it("keeps those of a label and of the ones under it when it is renamed", async () => {
    await stubMail();
    await renderLabels();
    await color("Work", "Red");
    await color("Work/Bills", "Blue");

    await rename("Work", "Office");

    await expect(colorOf("Office")).resolves.toBe("Red");
    await expect(colorOf("Office/Bills")).resolves.toBe("Blue");
    await expect(colorOf("Work")).resolves.toBe("No color");
    await expect(colorOf("Work/Bills")).resolves.toBe("No color");
  });

  it("forgets the one of a label deleted, not of those under it", async () => {
    await stubMail();
    await renderLabels();
    await color("Work", "Red");
    await color("Work/Bills", "Blue");

    await openMenu("Work");
    await userEvent.click(
      page.getByRole("menuitem", { name: "Delete the label" })
    );
    await userEvent.click(
      page.getByRole("button", { name: "Delete the label" })
    );

    await expect.poll(() => iconOf("Work")).toBe(iconOf("Office"));
    await expect(colorOf("Work/Bills")).resolves.toBe("Blue");
  });

  it("chooses the one of a new label with its name", async () => {
    await stubMail();
    await renderLabels();

    await userEvent.click(page.getByRole("button", { name: "New label" }));
    await userEvent.fill(name, "Office");
    await userEvent.click(page.getByRole("combobox", { name: "Color" }));
    await userEvent.click(page.getByRole("option", { name: "Green" }));
    await userEvent.click(page.getByRole("button", { name: "Create" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await expect(colorOf("Office")).resolves.toBe("Green");
  });

  it("creates the label when the device has no room for its color, and says so", async () => {
    await stubMail();
    await renderLabels();
    fillStorage();

    await userEvent.click(page.getByRole("button", { name: "New label" }));
    await userEvent.fill(name, "Office");
    await userEvent.click(page.getByRole("combobox", { name: "Color" }));
    await userEvent.click(page.getByRole("option", { name: "Green" }));
    await userEvent.click(page.getByRole("button", { name: "Create" }));

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect
      .element(page.getByText(/Could not keep the color/u).first())
      .toBeVisible();
  });

  it("changes in the dialog offline, as long as the name stays", async () => {
    stubApi(() => unreachable);
    await renderLabels();
    onlineManager.setOnline(false);
    onTestFinished(() => {
      onlineManager.setOnline(true);
    });

    await openMenu("Work");
    await userEvent.click(page.getByRole("menuitem", { name: "Rename" }));
    await userEvent.fill(name, "Office");
    await expect
      .element(page.getByText(/Connect to the internet/u).first())
      .toBeVisible();

    await userEvent.fill(name, "Work");
    await userEvent.click(page.getByRole("combobox", { name: "Color" }));
    await userEvent.click(page.getByRole("option", { name: "Green" }));
    await userEvent.click(page.getByRole("button", { name: "Rename" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await expect(colorOf("Work")).resolves.toBe("Green");
  });
});
