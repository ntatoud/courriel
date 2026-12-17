import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  MAILBOX,
  ACCOUNTS,
  answers,
  bills,
  CONVERSATIONS,
  me,
  renderMail,
  summary,
} from "#/lib/test-mail.tsx";
import { stubApi, unreachable } from "#/lib/test-utils.tsx";
import { ConversationPage } from "#/modules/mail/conversation-page.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";

const PHONE = [390, 844] as const;

const submit = async (password: string) => {
  await userEvent.fill(page.getByLabelText("Gmail address"), me.address);
  await userEvent.fill(
    page.getByRole("textbox", { name: "App password" }),
    password
  );
  await userEvent.click(page.getByRole("button", { name: "Connect" }));
};

describe(MailPage, () => {
  it("connects an account, then lists its conversations", async () => {
    let email: string | null = null;

    stubApi(({ body, method, path }) => {
      if (path !== ACCOUNTS) {
        return { body: answers.get(path), status: 200 };
      }

      if (method === "GET") {
        return {
          body: email === null ? [] : [{ email }],
          status: 200,
        };
      }

      if (JSON.stringify(body).includes("abcdefghijklmnop")) {
        email = me.address;

        return { status: 204 };
      }

      return { body: { _tag: "MailCredentialsRefused" }, status: 403 };
    });

    await renderMail("/mail/inbox");
    await submit("my usual password");

    await expect
      .element(
        page.getByText("Google refused this address and app password.").first()
      )
      .toBeVisible();

    await submit("abcdefghijklmnop");

    await expect
      .element(page.getByRole("link", { name: /Grace Hopper.*Invoice/u }))
      .toBeVisible();
  });

  it("asks Google once for an app password it revoked, as each try is a failed login", async () => {
    let tries = 0;

    stubApi(({ path }) => {
      if (path !== CONVERSATIONS) {
        return { body: answers.get(path), status: 200 };
      }

      tries += 1;

      return { body: { _tag: "MailCredentialsRefused" }, status: 403 };
    });

    await renderMail();

    await expect
      .element(page.getByRole("link", { name: "Reconnect" }))
      .toBeVisible();
    expect(tries).toBe(1);
  });

  it("says the mail is not available offline", async () => {
    stubApi(() => unreachable);

    await renderMail();

    await expect
      .element(page.getByText("Not available offline").first())
      .toBeVisible();
  });

  it("loads the older conversations at the end of the list, one that moved between pages once", async () => {
    stubApi(({ path, query }) => {
      if (path !== CONVERSATIONS) {
        return { body: answers.get(path), status: 200 };
      }

      return {
        body:
          query?.before === "40"
            ? {
                conversations: [
                  summary("900", "Invoice"),
                  summary("800", "Older"),
                ],
                next: null,
              }
            : { conversations: [summary("900", "Invoice")], next: 40 },
        status: 200,
      };
    });

    await renderMail();

    await expect
      .element(page.getByRole("link", { name: /Older/u }))
      .toBeVisible();
    expect(
      page.getByRole("link", { name: /Invoice/u }).elements()
    ).toHaveLength(1);
  });

  it("opens another folder from the panel of a phone", async () => {
    await page.viewport(...PHONE);

    stubApi(({ path, query }) => ({
      body:
        path === CONVERSATIONS && query?.folder === bills.id
          ? { conversations: [summary("700", "Electricity")], next: null }
          : answers.get(path),
      status: 200,
    }));

    await renderMail();

    await userEvent.click(
      page.getByRole("button", { name: "Open the folders" })
    );
    await userEvent.click(page.getByRole("link", { name: "Bills" }));

    await expect
      .element(page.getByRole("link", { name: /Electricity/u }))
      .toBeVisible();
    await expect
      .element(page.getByRole("link", { name: "Bills" }))
      .not.toBeInTheDocument();
  });
});

describe(ConversationPage, () => {
  it("shows the sender's HTML where its scripts cannot run, what it quotes folded", async () => {
    stubApi(({ path }) => ({ body: answers.get(path), status: 200 }));
    await renderMail(`${MAILBOX}/inbox/900`);

    const frame = page.getByTitle("Content of the message");

    await expect
      .element(frame)
      .toHaveAttribute("sandbox", expect.not.stringContaining("allow-scripts"));

    const content = page.frameLocator(frame);

    await expect.element(content.getByText("Merci")).toBeVisible();
    await expect.element(content.getByText("Before")).not.toBeVisible();
    expect(document.title).not.toBe("owned");

    await expect
      .element(page.getByRole("link", { name: "Download invoice.pdf" }))
      .toHaveAttribute(
        "href",
        "/api/mail/messages/900/attachments/2?account=ada%40example.com&folder=inbox"
      );
  });

  it("goes back to the list on a phone", async () => {
    await page.viewport(...PHONE);
    stubApi(({ path }) => ({ body: answers.get(path), status: 200 }));
    await renderMail(`${MAILBOX}/inbox/900`);

    await expect
      .element(page.getByRole("link", { name: /Grace Hopper.*Invoice/u }))
      .not.toBeInTheDocument();

    await userEvent.click(page.getByRole("link", { name: "Back to the list" }));

    await expect
      .element(page.getByRole("link", { name: /Grace Hopper.*Invoice/u }))
      .toBeVisible();
  });
});
