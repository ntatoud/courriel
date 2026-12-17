import { onlineManager } from "@tanstack/react-query";
import { Schema } from "effect";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { FilterRun } from "@courriel/contracts/mail/mail-filter";

import {
  answers,
  bills,
  CONVERSATIONS,
  grace,
  MAILBOX,
  me,
  renderMail,
  renderSettings,
  stubMail,
  summary,
} from "#/lib/test-mail.tsx";
import { fillStorage, stubApi } from "#/lib/test-utils.tsx";
import { FiltersSetting } from "#/modules/filters/filters-setting.tsx";
import { filtersOf, keepFilter } from "#/modules/filters/kept-filters.ts";

const RUN = "/api/mail/filters/run";

const LABELS = "/api/mail/labels";

const decodeRun = Schema.decodeUnknownSync(FilterRun);

const progress = { seen: [], since: "2026-12-17T12:00:00.000Z" };

const ran = (filed: number) => ({ body: { filed, progress }, status: 200 });

const kept = {
  email: me.address,
  filter: {
    from: grace.address,
    keepsInbox: false,
    label: bills.name,
    subject: null,
    to: null,
  },
  id: "1",
};

const field = (name: string) => page.getByRole("textbox", { name });

const button = (name: string) =>
  page.getByRole("button", { exact: true, name });

const dialog = page.getByRole("dialog", { name: "New filter" });

const chooseLabel = async (name: string) => {
  await userEvent.click(page.getByRole("combobox", { name: "File under" }));
  await userEvent.click(page.getByRole("option", { name }));
};

const openNew = async () => {
  await renderSettings("filters", { toasts: true });
  await userEvent.click(button("New filter"));
  await expect.element(dialog).toBeVisible();
};

const goOffline = () => {
  onlineManager.setOnline(false);
  onTestFinished(() => {
    onlineManager.setOnline(true);
  });
};

describe(FiltersSetting, () => {
  it("adds a filter, edits it, deletes it and takes that back", async () => {
    await stubMail(() => ran(0));
    await openNew();

    await userEvent.fill(field("From"), " grace@example.com ");
    await chooseLabel(bills.name);
    await userEvent.click(button("Create the filter"));
    await expect.element(dialog).not.toBeInTheDocument();
    expect(filtersOf(me.address)).toMatchObject([{ filter: kept.filter }]);

    await userEvent.click(button("Edit the filter: grace@example.com"));
    await expect.element(field("From")).toHaveValue("grace@example.com");
    await userEvent.fill(field("Subject"), "invoice");
    await userEvent.click(
      page.getByRole("checkbox", { name: "Keep in the inbox too" })
    );
    await userEvent.click(button("Save"));

    const remove = button("Delete the filter: grace@example.com, invoice");
    await userEvent.click(remove);
    await expect.element(remove).not.toBeInTheDocument();
    expect(filtersOf(me.address)).toStrictEqual([]);

    await userEvent.click(page.getByRole("button", { name: "Undo" }));
    await expect.element(remove).toBeVisible();
    expect(filtersOf(me.address)).toMatchObject([
      { filter: { ...kept.filter, keepsInbox: true, subject: "invoice" } },
    ]);
  });

  it("files the mail already there under a label it creates", async () => {
    const sent = stubApi(({ path }) => {
      if (path === LABELS) {
        return { status: 204 };
      }

      return path === RUN ? ran(3) : { body: answers.get(path), status: 200 };
    });

    await openNew();

    await userEvent.fill(field("Subject"), "invoice");
    await chooseLabel("New label");
    await userEvent.fill(field("Name of the new label"), "Invoices");
    await userEvent.click(
      page.getByRole("checkbox", {
        name: "Also file the mail already in the inbox",
      })
    );
    await userEvent.click(button("Create the filter"));

    await expect
      .element(page.getByText("Filter saved. Messages filed: 3").first())
      .toBeVisible();

    const [created, run] = sent;
    expect(created).toMatchObject({
      body: { name: "Invoices" },
      path: LABELS,
    });
    expect(run?.path).toBe(RUN);
    expect(decodeRun(run?.body)).toMatchObject({
      filters: [{ label: "Invoices", subject: "invoice" }],
      progress: { since: new Date(0) },
    });
  });

  it("asks for something to look for", async () => {
    await stubMail();
    await openNew();

    await chooseLabel(bills.name);
    await userEvent.click(button("Create the filter"));

    await expect
      .element(page.getByText("Fill in at least one of From, To and Subject."))
      .toBeVisible();
    expect(filtersOf(me.address)).toStrictEqual([]);
  });

  it("says so when the device has no room for the filter", async () => {
    await stubMail();
    await openNew();

    await userEvent.fill(field("From"), "grace");
    await chooseLabel(bills.name);
    fillStorage();
    await userEvent.click(button("Create the filter"));

    await expect.element(page.getByText(/no room left/u).first()).toBeVisible();
    await expect.element(dialog).toBeVisible();
  });

  it("writes a filter offline, but no label", async () => {
    await stubMail();
    await openNew();
    await expect
      .element(page.getByRole("combobox", { name: "File under" }))
      .toBeVisible();
    goOffline();

    await userEvent.fill(field("From"), "grace");
    await chooseLabel("New label");
    await expect.element(button("Create the filter")).toBeDisabled();

    await chooseLabel(bills.name);
    await userEvent.click(button("Create the filter"));
    await expect.element(dialog).not.toBeInTheDocument();
    expect(filtersOf(me.address)).toHaveLength(1);
  });

  it("tells a filter whose label is gone", async () => {
    await stubMail(() => ran(0));
    keepFilter({ ...kept, filter: { ...kept.filter, label: "Gone" } });
    await renderSettings("filters");

    await expect
      .element(page.getByText(/This label no longer exists/u))
      .toBeVisible();
  });
});

describe("filters over the mail", () => {
  it("files new mail before the inbox shows it", async () => {
    keepFilter(kept);
    let isFiled = false;

    const sent = stubApi(({ method, path }) => {
      if (path === RUN) {
        isFiled = true;

        return ran(1);
      }

      if (path === CONVERSATIONS && method === "GET") {
        const subject = isFiled ? "Lunch" : "Not filed yet";

        return {
          body: { conversations: [summary("2", subject)], next: null },
          status: 200,
        };
      }

      return { body: answers.get(path), status: 200 };
    });

    await renderMail();

    await expect.element(page.getByText("Lunch")).toBeVisible();
    expect(sent.filter(({ path }) => path === RUN)).toHaveLength(1);
    expect(decodeRun(sent[0]?.body).filters).toStrictEqual([kept.filter]);
    await expect
      .poll(() => localStorage.getItem(`filter-progress:${me.address}`))
      .toContain(progress.since);
  });

  it("shows the inbox when the filters fail", async () => {
    keepFilter(kept);
    await stubMail(() => ({ body: { _tag: "MailUnreachable" }, status: 502 }));

    await renderMail();

    await expect.element(page.getByText("Lunch")).toBeVisible();
  });

  it("asks nothing of an account without a filter", async () => {
    const sent = await stubMail();
    await renderMail();

    await expect.element(page.getByText("Lunch")).toBeVisible();
    expect(sent).toStrictEqual([]);
  });

  it("starts one from a message, with its sender", async () => {
    await stubMail();
    await renderMail(`${MAILBOX}/inbox/1`);

    await userEvent.click(page.getByRole("button", { name: "More actions" }));
    await userEvent.click(
      page.getByRole("menuitem", { name: "Filter mail from this sender" })
    );

    await expect.element(field("From")).toHaveValue(grace.address);
  });
});
