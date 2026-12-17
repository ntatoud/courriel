import { describe, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { AGENT_CHANGE_EVENT } from "@courriel/contracts/agents";

import { askPage } from "#/lib/test-agent.ts";
import { me, renderSettings, stubMail } from "#/lib/test-mail.tsx";
import { fillStorage } from "#/lib/test-utils.tsx";
import { filtersOf, keepFilter } from "#/modules/filters/kept-filters.ts";

const filter = {
  from: "@shop.example",
  keepsInbox: false,
  label: "Work",
  subject: null,
  to: null,
};

const kept = { email: me.address, filter, id: "1" };

const openSettings = async () => {
  await stubMail();
  await renderSettings("filters");
  await expect
    .element(page.getByRole("button", { name: /filter/iu }).first())
    .toBeVisible();
};

describe("the filters, for an agent", () => {
  it("shows in the settings the one it adds, changes and deletes", async () => {
    await openSettings();

    const added = await askPage({ _tag: "AddFilter", filter });
    const [first] = filtersOf(me.address);
    const id = first?.id ?? "";

    expect(added).toStrictEqual({ _tag: "Filters", filters: [{ filter, id }] });
    await expect.element(page.getByText("@shop.example").first()).toBeVisible();

    const changed = { ...filter, from: "@news.example" };
    await askPage({
      _tag: "ReplaceFilter",
      before: filter,
      filter: changed,
      id,
    });

    await expect(askPage({ _tag: "ReadFilters" })).resolves.toStrictEqual({
      _tag: "Filters",
      filters: [{ filter: changed, id }],
    });
    await expect.element(page.getByText("@news.example").first()).toBeVisible();

    await askPage({ _tag: "ReplaceFilter", before: changed, filter: null, id });
    await expect
      .element(page.getByText("@news.example"))
      .not.toBeInTheDocument();
  });

  it("leaves alone one that is no longer what the User saw", async () => {
    await openSettings();
    keepFilter(kept);

    const before = { ...filter, label: "Job" };

    const changed = { _tag: "FilterRefused", reason: "FilterChanged" };

    await expect(
      askPage({ _tag: "ReplaceFilter", before, filter: null, id: "1" })
    ).resolves.toStrictEqual(changed);
    await expect(
      askPage({ _tag: "ReplaceFilter", before: filter, filter, id: "2" })
    ).resolves.toStrictEqual(changed);

    expect(filtersOf(me.address)).toStrictEqual([kept]);
  });

  it("says when this device has no room for one", async () => {
    await openSettings();
    fillStorage();

    await expect(askPage({ _tag: "AddFilter", filter })).resolves.toStrictEqual(
      { _tag: "FilterRefused", reason: "NoRoom" }
    );
  });

  it.each([
    ["Job", ["Job"]],
    [null, []],
  ])("follow the label it renames or deletes: %s", async (to, labels) => {
    await openSettings();
    keepFilter(kept);

    globalThis.dispatchEvent(
      new CustomEvent(AGENT_CHANGE_EVENT, {
        detail: { account: me.address, label: { from: "Work", to } },
      })
    );

    expect(
      filtersOf(me.address).map((each) => each.filter.label)
    ).toStrictEqual(labels);
  });
});
