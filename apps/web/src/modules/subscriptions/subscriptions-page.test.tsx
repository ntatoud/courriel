import { onlineManager } from "@tanstack/react-query";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { AGENT_CHANGE_EVENT } from "@courriel/contracts/agents";

import { answers, MAILBOX, me, renderMail } from "#/lib/test-mail.tsx";
import { stubApi } from "#/lib/test-utils.tsx";
import { failureWords } from "#/modules/subscriptions/subscription-ends.ts";
import { SubscriptionsPage } from "#/modules/subscriptions/subscriptions-page.tsx";

const WIDTH = 1280;
const HEIGHT = 800;

const LIST = "/api/mail/subscriptions";
const END = `${LIST}/end`;

const brief = {
  address: "brief@news.example",
  count: 612,
  date: "2026-11-30T15:04:00.000Z",
  list: "brief.news.example",
  name: "Morning Brief",
  way: { _tag: "OneClick" },
};

const shop = {
  address: "shop@books.example",
  count: 1,
  date: "2026-11-02T15:04:00.000Z",
  list: null,
  name: "Harbour Books",
  way: { _tag: "Mail" },
};

type Row = Omit<typeof brief, "list" | "way"> & {
  readonly list: string | null;
  readonly way: object | null;
};

interface Answer {
  readonly body: unknown;
  readonly status: number;
}

const moved = (count: number) =>
  ({ body: { moved: count }, status: 200 }) satisfies Answer;

const failed = (tag: string) =>
  ({ body: { _tag: tag }, status: 502 }) satisfies Answer;

const stubSubscriptions = async ({
  outcomes = [],
  rows = [brief, shop],
  ...rest
}: {
  readonly inboxOnly?: boolean;
  readonly outcomes?: Answer[];
  readonly rows?: Row[];
  readonly since?: string | null;
} = {}) => {
  await page.viewport(WIDTH, HEIGHT);

  return stubApi(({ path }) => {
    if (path === LIST) {
      return {
        body: { inboxOnly: false, since: null, subscriptions: rows, ...rest },
        status: 200,
      };
    }

    if (path === END) {
      const answer = outcomes.shift() ?? moved(0);

      if (answer.status === 200 && outcomes.length === 0) {
        rows.shift();
      }

      return answer;
    }

    return { body: answers.get(path), status: 200 };
  });
};

const open = async () => await renderMail(`${MAILBOX}/subscriptions`);

const unsubscribeFrom = (name: string) =>
  page.getByRole("button", { exact: true, name: `Unsubscribe from ${name}` });

const dialog = page.getByRole("alertdialog");

const confirm = dialog.getByRole("button", {
  exact: true,
  name: "Unsubscribe",
});

const tryAgain = page.getByRole("button", { exact: true, name: "Try again" });

const row = (name: string) =>
  page.getByRole("listitem").filter({ hasText: name });

const request = (action: string, { address, list }: Row = brief) => ({
  body: { action, address, list },
  method: "POST",
  path: END,
  query: { account: me.address },
});

describe(SubscriptionsPage, () => {
  it("opens from the sidebar, and shows each with its count and its newest date", async () => {
    await stubSubscriptions();
    await renderMail();

    await userEvent.click(page.getByRole("link", { name: "Subscriptions" }));

    await expect
      .element(row("Morning Brief"))
      .toHaveTextContent(
        "Morning Briefbrief@news.example612 messagesNewest: Nov 30Unsubscribe"
      );
    await expect
      .element(row("Harbour Books"))
      .toHaveTextContent(
        "Harbour Booksshop@books.example1 messageNewest: Nov 2Unsubscribe"
      );
    await expect
      .element(page.getByRole("link", { name: "Subscriptions" }))
      .toHaveAttribute("aria-current", "page");
  });

  it("changes nothing when cancelled, then unsubscribes and moves the mail in one confirmation", async () => {
    const sent = await stubSubscriptions({ outcomes: [moved(612)] });
    await open();

    await userEvent.click(unsubscribeFrom("Morning Brief"));
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await expect.element(dialog).not.toBeInTheDocument();
    expect(sent).toStrictEqual([]);

    await userEvent.click(unsubscribeFrom("Morning Brief"));
    await expect
      .element(dialog.getByRole("checkbox", { name: /messages \(612\)/u }))
      .toBeChecked();
    await userEvent.click(confirm);

    await expect
      .element(page.getByText(/Messages moved to the trash: 612/u))
      .toBeVisible();
    await expect.element(row("brief@news.example")).not.toBeInTheDocument();
    expect(sent).toStrictEqual([request("UnsubscribeAndTrash")]);
  });

  it("works from the keyboard, which stays in the list when the row goes", async () => {
    await stubSubscriptions({ outcomes: [moved(612)] });
    await open();

    await expect.element(unsubscribeFrom("Morning Brief")).toBeVisible();
    unsubscribeFrom("Morning Brief").element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog).toBeVisible();
    confirm.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(unsubscribeFrom("Harbour Books")).toHaveFocus();
  });

  it("keeps the keyboard in the row through a retry, then in the list once it is empty", async () => {
    await stubSubscriptions({
      outcomes: [
        failed("UnsubscribeFailed"),
        failed("UnsubscribeFailed"),
        failed("MailUnreachable"),
        moved(612),
      ],
      rows: [brief],
    });
    await open();

    await userEvent.click(unsubscribeFrom("Morning Brief"));
    await userEvent.click(confirm);
    await expect.element(tryAgain).toBeEnabled();

    tryAgain.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(unsubscribeFrom("Morning Brief")).toHaveFocus();

    const onlyTrash = page.getByRole("button", {
      name: "Only move to the trash",
    });

    await expect.element(onlyTrash).toBeEnabled();
    onlyTrash.element().focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(
      dialog.getByRole("button", { name: "Move to the trash" })
    );
    await expect.element(onlyTrash).not.toBeInTheDocument();
    await expect.element(unsubscribeFrom("Morning Brief")).toHaveFocus();

    await expect.element(tryAgain).toBeEnabled();
    tryAgain.element().focus();
    await userEvent.keyboard("{Enter}");
    await expect
      .element(page.getByRole("region", { name: "Subscriptions" }))
      .toHaveFocus();
  });

  it.each([
    "FolderNotFound",
    "MailCredentialsRefused",
    "MailNotConnected",
    "MailUnreachable",
    "UnsubscribeFailed",
  ])("says that nothing was done when the server answers %s", (tag) => {
    expect(
      failureWords("Morning Brief", { action: "UnsubscribeAndTrash", tag })
    ).toBe("Could not unsubscribe you from Morning Brief. Nothing was moved.");
  });

  it("only unsubscribes when the box is unchecked, and checks it again for the next", async () => {
    const sent = await stubSubscriptions({
      outcomes: [moved(0), moved(0)],
      rows: [shop],
    });

    await open();

    await userEvent.click(unsubscribeFrom("Harbour Books"));
    await userEvent.click(dialog.getByRole("checkbox"));
    await userEvent.click(confirm);
    await expect
      .element(page.getByText("Request to unsubscribe sent to Harbour Books"))
      .toBeVisible();
    expect(sent).toStrictEqual([request("Unsubscribe", shop)]);

    await userEvent.click(unsubscribeFrom("Harbour Books"));
    await expect.element(dialog.getByRole("checkbox")).toBeChecked();
  });

  it("offers to try again or only move the mail when the unsubscribing fails", async () => {
    const sent = await stubSubscriptions({
      outcomes: [
        failed("UnsubscribeFailed"),
        failed("UnsubscribeFailed"),
        moved(612),
      ],
    });

    await open();

    await userEvent.click(unsubscribeFrom("Morning Brief"));
    await userEvent.click(confirm);
    await expect
      .element(row("Morning Brief").getByText(/Nothing was moved/u))
      .toBeVisible();

    await userEvent.click(tryAgain);
    await userEvent.click(
      page.getByRole("button", { name: "Only move to the trash" })
    );
    await userEvent.click(
      dialog.getByRole("button", { name: "Move to the trash" })
    );

    await expect
      .poll(() => sent)
      .toStrictEqual([
        request("UnsubscribeAndTrash"),
        request("UnsubscribeAndTrash"),
        request("Trash"),
      ]);
  });

  it("never unsubscribes twice when only the mail failed to move, even back from another page", async () => {
    const sent = await stubSubscriptions({
      outcomes: [failed("MailNotMoved"), failed("MailUnreachable"), moved(5)],
    });

    const router = await open();

    await userEvent.click(unsubscribeFrom("Morning Brief"));
    await userEvent.click(confirm);
    await expect
      .element(row("Morning Brief").getByText(/was sent .* did not move/u))
      .toBeVisible();

    router.history.push(`${MAILBOX}/inbox`);
    await expect.element(tryAgain).not.toBeInTheDocument();
    router.history.back();

    await userEvent.click(tryAgain);
    await expect
      .element(row("Morning Brief").getByText(/Could not move all/u))
      .toBeVisible();
    await expect
      .element(unsubscribeFrom("Morning Brief"))
      .not.toBeInTheDocument();
    await userEvent.click(tryAgain);

    await expect
      .poll(() => sent)
      .toStrictEqual([
        request("UnsubscribeAndTrash"),
        request("Trash"),
        request("Trash"),
      ]);
  });

  it("opens the sender's page when it has only that, moves the mail, and says where to finish", async () => {
    const url = `${location.origin}/leave`;
    const paged = { ...brief, way: { _tag: "Page", url } };

    const sent = await stubSubscriptions({
      outcomes: [moved(612)],
      rows: [paged, shop],
    });

    await open();

    await userEvent.click(unsubscribeFrom("Morning Brief"));
    const link = dialog.getByRole("link", { name: "Open the page" });
    await expect.element(link).toHaveAttribute("href", url);
    await expect.element(link).toHaveAttribute("target", "_blank");
    link.element().addEventListener("click", (event) => {
      event.preventDefault();
    });
    await userEvent.click(link);

    await expect.element(page.getByText(/Finish on its page/u)).toBeVisible();
    expect(sent).toStrictEqual([request("Trash")]);
  });

  it("only offers the trash for a sender that gives no way out", async () => {
    const sent = await stubSubscriptions({
      outcomes: [moved(612)],
      rows: [{ ...brief, way: null }],
    });

    await open();

    await userEvent.click(
      page.getByRole("button", { name: "Move to the trash: Morning Brief" })
    );
    await expect
      .element(dialog.getByText(/no way to unsubscribe/u))
      .toBeVisible();
    await userEvent.click(
      dialog.getByRole("button", { name: "Move to the trash" })
    );

    await expect.element(page.getByText("No subscriptions")).toBeVisible();
    expect(sent).toStrictEqual([request("Trash")]);
  });

  it("tells two lists of one sender apart, and says how far back it looked", async () => {
    await stubSubscriptions({
      rows: [brief, { ...brief, count: 48, list: "markets.news.example" }],
      since: "2026-03-04T15:04:00.000Z",
    });
    await open();

    await expect
      .element(unsubscribeFrom("Morning Brief (markets.news.example)"))
      .toBeVisible();
    await expect.element(page.getByText(/back to Mar 4, 2026/u)).toBeVisible();
    await expect.element(page.getByText("at least 48 messages")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Look further back" }))
      .toBeEnabled();
  });

  it("shows what an agent ended", async () => {
    const rows: Row[] = [brief, shop];
    await stubSubscriptions({ rows });
    await open();
    await expect.element(unsubscribeFrom("Morning Brief")).toBeVisible();

    rows.shift();
    globalThis.dispatchEvent(
      new CustomEvent(AGENT_CHANGE_EVENT, {
        detail: { account: me.address, label: null },
      })
    );

    await expect
      .element(unsubscribeFrom("Morning Brief"), { timeout: 5000 })
      .not.toBeInTheDocument();
  });

  it("cannot be pressed offline", async () => {
    await stubSubscriptions();
    await open();
    await expect.element(unsubscribeFrom("Morning Brief")).toBeEnabled();

    onlineManager.setOnline(false);
    onTestFinished(() => {
      onlineManager.setOnline(true);
    });

    await expect.element(unsubscribeFrom("Morning Brief")).toBeDisabled();
  });

  it("says a failed look, and looks again", async () => {
    const found = { inboxOnly: true, since: null, subscriptions: [] };

    const looks = [
      { body: { _tag: "FolderNotFound" }, status: 404 },
      { body: found, status: 200 },
    ];

    await page.viewport(WIDTH, HEIGHT);
    stubApi(({ path }) => ({
      ...((path === LIST ? looks.shift() : undefined) ?? {
        body: answers.get(path),
        status: 200,
      }),
    }));
    await open();

    await userEvent.click(tryAgain);

    await expect.element(page.getByText("No subscriptions")).toBeVisible();
    await expect
      .element(page.getByText(/only the inbox is counted/u))
      .toBeVisible();
  });
});
