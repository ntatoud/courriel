import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  MAILBOX,
  answers,
  CONVERSATIONS,
  renderMail,
  summary,
} from "#/lib/test-mail.tsx";
import { stubApi } from "#/lib/test-utils.tsx";
import { SearchBar } from "#/modules/mail/search-bar.tsx";

const stubSearch = () =>
  stubApi(({ path, query }) => {
    if (path !== CONVERSATIONS) {
      return { body: answers.get(path), status: 200 };
    }

    const { folder = "", search = "" } = query ?? {};

    return {
      body: {
        conversations: [summary("1", `[${search}] in ${folder}`)],
        next: null,
      },
      status: 200,
    };
  });

const list = (search: string, folder: string) =>
  page.getByText(`[${search}] in ${folder}`);

const box = () => page.getByRole("searchbox", { name: "Search mail" });
const chip = (name: string) => page.getByRole("button", { name });

describe(SearchBar, () => {
  it("searches all the mail, narrows to the folder it started in, and goes back there", async () => {
    stubSearch();
    await renderMail(`${MAILBOX}/label:Work%2FBills`);
    await expect.element(list("", "label:Work/Bills")).toBeVisible();

    await userEvent.keyboard("/");
    await userEvent.keyboard("from:grace");
    await expect.element(list("from:grace", "all")).toBeVisible();
    await expect.element(box()).toHaveFocus();

    await userEvent.click(chip("Only in Work/Bills"));
    await expect.element(list("from:grace", "label:Work/Bills")).toBeVisible();

    await userEvent.clear(box());
    await expect.element(list("", "label:Work/Bills")).toBeVisible();
  });

  it("filters the folder on screen, alone or with a search", async () => {
    stubSearch();
    await renderMail();

    await userEvent.click(chip("Unread"));
    await expect.element(list("is:unread", "inbox")).toBeVisible();

    await userEvent.click(chip("Attachments"));
    await expect
      .element(list("is:unread has:attachment", "inbox"))
      .toBeVisible();

    await userEvent.click(chip("Unread"));
    await userEvent.fill(box(), "invoice");
    await expect.element(list("invoice has:attachment", "all")).toBeVisible();
  });
});
