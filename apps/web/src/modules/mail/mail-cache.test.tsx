import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { bills, renderMail, stubMail } from "#/lib/test-mail.tsx";
import { showLabelChange } from "#/modules/mail/mail-cache.ts";

const FOLDERS = "/api/mail/folders";

const label = (name: string) => ({ ...bills, id: `label:${name}`, name });

const inboxWith = (unread: number) => ({
  id: "inbox",
  name: "INBOX",
  role: "inbox",
  total: 9,
  unread,
});

const BEFORE = ["Office", "Work", "Work/Bills", "Zoo"];

const listings = () => {
  const answers = new Map<string, unknown>();

  const list = (unread: number, names: readonly string[]) => {
    answers.set(FOLDERS, [inboxWith(unread), ...names.map(label)]);
  };

  list(1, BEFORE);

  return { answers, list };
};

const listed = async (unread: number) => {
  await expect
    .element(page.getByRole("link", { name: `Inbox ${unread} unread` }))
    .toBeVisible();
};

const readAgain = () => {
  globalThis.dispatchEvent(new Event("visibilitychange"));
};

const shown = () =>
  page
    .getByRole("navigation", { name: "Folders" })
    .getByRole("button", { name: /^Actions for/u })
    .elements()
    .map((button) =>
      button.getAttribute("aria-label")?.replace("Actions for ", "")
    );

const submit = async (name: string, action: "Create" | "Rename") => {
  await userEvent.fill(page.getByRole("textbox", { name: "Name" }), name);
  await userEvent.click(page.getByRole("button", { name: action }));
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
};

const create = async (name: string) => {
  await userEvent.click(page.getByRole("button", { name: "New label" }));
  await submit(name, "Create");
};

const choose = async (name: string, item: string) => {
  await userEvent.click(
    page.getByRole("button", { exact: true, name: `Actions for ${name}` })
  );
  await userEvent.click(page.getByRole("menuitem", { name: item }));
};

const rename = async (name: string, to: string) => {
  await choose(name, "Rename");
  await submit(to, "Rename");
};

const remove = async (name: string) => {
  await choose(name, "Delete the label");
  await userEvent.click(page.getByRole("button", { name: "Delete the label" }));
};

const openFiling = async (menu: "Labels" | "Move to") => {
  await userEvent.click(page.getByRole("link", { name: /Lunch/u }), {
    button: "right",
  });
  await userEvent.click(
    page.getByRole("menuitem", { exact: true, name: menu })
  );
};

describe(showLabelChange, () => {
  it.each([
    {
      after: ["Office", "Travel", "Work", "Work/Bills", "Zoo"],
      change: async () => {
        await create("Travel");
      },
      what: "created",
    },
    {
      after: ["Office", "Work", "Work/audits", "Work/Bills", "Zoo"],
      change: async () => {
        await create("Work/audits");
      },
      what: "created under another",
    },
    {
      after: ["Job", "Job/Bills", "Office", "Zoo"],
      change: async () => {
        await rename("Work", "Job");
      },
      what: "renamed with those under it",
    },
    {
      after: BEFORE,
      between: ["Desk", "Work", "Work/Bills", "Zoo"],
      change: async () => {
        await rename("Office", "Desk");
        await rename("Desk", "Office");
      },
      what: "renamed and back",
    },
    {
      after: ["Office", "Work/Bills", "Zoo"],
      change: async () => {
        await remove("Work");
      },
      what: "deleted, not those under it",
    },
  ])(
    "keeps a label as the User left it, in its place, while Gmail still lists the old ones: $what",
    async ({ after, between = BEFORE, change }) => {
      const { answers, list } = listings();
      await stubMail(undefined, answers);
      await renderMail();
      await listed(1);

      list(2, BEFORE);
      await change();
      await listed(2);
      expect(shown()).toStrictEqual(after);

      list(3, between);
      readAgain();
      await listed(3);
      expect(shown()).toStrictEqual(after);

      list(4, after);
      readAgain();
      await listed(4);
      expect(shown()).toStrictEqual(after);
    }
  );

  it("shows a new one in the menus of a conversation and of the collapsed sidebar", async () => {
    const { answers, list } = listings();
    await stubMail(undefined, answers);
    await renderMail();
    await listed(1);

    list(2, BEFORE);
    await create("Work/Audits");
    await listed(2);

    await openFiling("Move to");
    await expect
      .element(page.getByRole("menuitem", { name: "Work/Audits" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}{Escape}");

    await openFiling("Labels");
    await expect
      .element(page.getByRole("menuitemcheckbox", { name: "Work/Audits" }))
      .toBeVisible();
    await userEvent.keyboard("{Escape}{Escape}");

    await userEvent.click(
      page.getByRole("button", { name: "Collapse the sidebar" }).first()
    );
    await userEvent.click(
      page.getByRole("button", { exact: true, name: "Labels" }).first()
    );
    await expect
      .element(page.getByRole("menuitem", { name: "Work/Audits" }))
      .toBeVisible();
  });

  it("lets a new one go once Gmail has listed it and no longer does", async () => {
    const { answers, list } = listings();
    await stubMail(undefined, answers);
    await renderMail();
    await listed(1);

    list(2, [...BEFORE, "Travel"]);
    await create("Travel");
    await listed(2);
    expect(shown()).toContain("Travel");

    list(3, BEFORE);
    readAgain();
    await listed(3);
    expect(shown()).toStrictEqual(BEFORE);
  });

  it("adds none when Gmail refuses it", async () => {
    const { answers } = listings();
    await stubMail(
      () => ({ body: { _tag: "LabelRefused" }, status: 409 }),
      answers
    );
    await renderMail();
    await listed(1);

    await userEvent.click(page.getByRole("button", { name: "New label" }));
    await userEvent.fill(page.getByRole("textbox", { name: "Name" }), "Travel");
    await userEvent.click(page.getByRole("button", { name: "Create" }));

    await expect
      .element(page.getByText(/Gmail refuses this name/u).first())
      .toBeVisible();
    expect(shown()).toStrictEqual(BEFORE);
  });
});
