import { onlineManager } from "@tanstack/react-query";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  answers,
  CONVERSATIONS,
  MAILBOX,
  me,
  message,
  renderMail,
  stubMail,
} from "#/lib/test-mail.tsx";
import { heldBack, stubApi } from "#/lib/test-utils.tsx";
import { UnsubscribeButton } from "#/modules/mail/unsubscribe-button.tsx";

const WIDTH = 1280;
const HEIGHT = 800;

const FAILED = { status: 502 };
const SENT = { status: 204 };

const OneClick = { _tag: "OneClick" };
const Mail = { _tag: "Mail" };
const Page = { _tag: "Page", url: "https://news.example/leave" };

const conversation = (...ways: readonly (object | null)[]) => ({
  folders: ["inbox"],
  id: "2",
  messages: ways.map((unsubscribe, index) => ({
    ...message,
    uid: index + 1,
    unread: false,
    unsubscribe,
  })),
  subject: "Lunch",
});

const LUNCH = `${CONVERSATIONS}/2`;

const row = page.getByRole("link", { name: /Lunch/u });
const item = page.getByRole("menuitem", { name: "Unsubscribe" });
const dialog = page.getByRole("alertdialog");

const openMenu = async () => {
  await userEvent.click(row, { button: "right" });
  await expect
    .element(page.getByRole("menuitem", { exact: true, name: "Reply" }))
    .toBeEnabled();
};

const WAYS = [
  {
    at: `${MAILBOX}/inbox/2`,
    from: "the message",
    press: async () => {
      await userEvent.click(
        page.getByRole("main").getByRole("button", { name: "Unsubscribe" })
      );
    },
  },
  {
    at: `${MAILBOX}/inbox`,
    from: "a right-click in the list",
    press: async () => {
      await openMenu();
      await userEvent.click(item);
    },
  },
];

const requestFor = (uid: number) => ({
  method: "POST",
  path: `/api/mail/messages/${uid}/unsubscribe`,
  query: { account: me.address, folder: "inbox" },
});

describe(UnsubscribeButton, () => {
  it.each(WAYS)(
    "asks the sender once the User confirms, and again after a failure, from $from",
    async ({ at, press }) => {
      const outcomes = [FAILED, SENT];

      const sent = await stubMail(
        () => outcomes.shift() ?? SENT,
        new Map([[LUNCH, conversation(OneClick)]])
      );

      await renderMail(at);

      await press();
      await expect
        .element(dialog.getByText("Unsubscribe from Grace Hopper?"))
        .toBeVisible();
      await userEvent.click(page.getByRole("button", { name: "Cancel" }));
      await expect.element(dialog).not.toBeInTheDocument();
      expect(sent).toStrictEqual([]);

      await press();
      await userEvent.click(
        dialog.getByRole("button", { name: "Unsubscribe" })
      );
      await userEvent.click(page.getByRole("button", { name: "Try again" }));

      await expect
        .element(page.getByText("Request to unsubscribe sent to Grace Hopper"))
        .toBeVisible();
      expect(sent).toStrictEqual([requestFor(1), requestFor(1)]);
    }
  );

  it.each(WAYS)(
    "leads to the sender's page, and sends nothing, from $from",
    async ({ at, press }) => {
      const sent = await stubMail(
        undefined,
        new Map([[LUNCH, conversation(Page)]])
      );

      await renderMail(at);

      await press();
      const open = dialog.getByRole("link", { name: "Open the page" });

      await expect.element(open).toHaveAttribute("href", Page.url);
      await expect.element(open).toHaveAttribute("target", "_blank");
      expect(sent).toStrictEqual([]);
    }
  );

  it("acts from the menu on the newest message that offers it, and says which account writes", async () => {
    const sent = await stubMail(
      undefined,
      new Map([[LUNCH, conversation(OneClick, Mail, null)]])
    );

    await renderMail();
    await openMenu();
    await userEvent.click(item);
    await expect
      .element(dialog.getByText(/an email from ada@example\.com/u))
      .toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Unsubscribe" }));

    await expect.poll(() => sent).toStrictEqual([requestFor(2)]);
  });

  it("is not in the menu when no message offers it, nor in Spam, nor for several conversations", async () => {
    await stubMail(
      undefined,
      new Map([
        [LUNCH, conversation(null)],
        [`${CONVERSATIONS}/3`, conversation(OneClick)],
      ])
    );
    const router = await renderMail();

    await userEvent.hover(row);
    await openMenu();
    await expect.element(item).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    const boxes = page.getByRole("checkbox", {
      name: "Select the conversation",
    });

    await userEvent.click(boxes.nth(1));
    await userEvent.click(boxes.nth(2));
    await userEvent.click(page.getByRole("link", { name: /Photos/u }), {
      button: "right",
    });
    await expect
      .element(page.getByRole("menu").getByText("2 selected"))
      .toBeVisible();
    await expect.element(item).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    router.history.push(`${MAILBOX}/spam`);
    await userEvent.click(page.getByRole("link", { name: /Photos/u }), {
      button: "right",
    });
    await expect
      .element(page.getByRole("menuitem", { name: "Not spam" }))
      .toBeVisible();
    await expect.element(item).not.toBeInTheDocument();
  });

  it("moves nothing under the pointer when the conversation is read after the menu opens", async () => {
    const gmail = heldBack();
    await page.viewport(WIDTH, HEIGHT);
    stubApi(({ path }) =>
      path === `${CONVERSATIONS}/900`
        ? { after: gmail.until, body: conversation(null), status: 200 }
        : { body: answers.get(path), status: 200 }
    );
    await renderMail();

    await userEvent.click(page.getByRole("link", { name: /Invoice/u }), {
      button: "right",
    });
    await expect.element(item).toBeDisabled();

    const spam = page.getByRole("menuitem", { name: "Report as spam" });
    const before = spam.element().getBoundingClientRect();
    gmail.letGo();
    await expect
      .element(page.getByRole("menuitem", { exact: true, name: "Reply" }))
      .toBeEnabled();
    await expect.element(item).toBeDisabled();

    expect(spam.element().getBoundingClientRect()).toStrictEqual(before);
  });

  it("cannot be pressed offline, in the message or in the menu", async () => {
    await stubMail(undefined, new Map([[LUNCH, conversation(OneClick)]]));
    await renderMail(`${MAILBOX}/inbox/2`);

    const button = page.getByRole("main").getByRole("button", {
      name: "Unsubscribe",
    });

    await expect.element(button).toBeEnabled();

    onlineManager.setOnline(false);
    onTestFinished(() => {
      onlineManager.setOnline(true);
    });

    await expect.element(button).toBeDisabled();
    await openMenu();
    await expect.element(item).toBeDisabled();
  });
});
