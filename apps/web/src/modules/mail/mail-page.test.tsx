import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { renderRoutes, stubApi, unreachable } from "#/lib/test-utils.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";
import { MessagePage } from "#/modules/mail/message-page.tsx";

const ACCOUNT = "/api/mail/account";

const invoice = {
  date: "2026-11-30T15:04:00.000Z",
  from: { address: "grace@example.com", name: "Grace Hopper" },
  read: false,
  subject: "Invoice",
  uid: 900,
};

const Mail = () => <MailPage page={1} />;
const Invoice = () => <MessagePage page={1} uid={900} />;

const gmail = ({ password }: { readonly password: string }) => {
  let email: string | null = null;

  return stubApi(({ body, method, path }) => {
    if (path !== ACCOUNT) {
      return { body: { messages: [invoice], total: 1 }, status: 200 };
    }

    if (method === "GET") {
      return { body: { email }, status: 200 };
    }

    if (JSON.stringify(body).includes(password)) {
      email = "ada@example.com";

      return { status: 204 };
    }

    return { body: { _tag: "MailCredentialsRefused" }, status: 403 };
  });
};

const submit = async (password: string) => {
  await userEvent.fill(page.getByLabelText("Gmail address"), "ada@example.com");
  await userEvent.fill(
    page.getByRole("textbox", { name: "App password" }),
    password
  );
  await userEvent.click(page.getByRole("button", { name: "Connect" }));
};

describe(MailPage, () => {
  it("connects an account, then lists its messages", async () => {
    gmail({ password: "abcdefghijklmnop" });
    await renderRoutes({ "/": Mail });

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
    await expect.element(page.getByText("1-1 of 1")).toBeVisible();
  });
});

describe("MailPage, its app password revoked", () => {
  it("asks Google once, as each try is a failed login", async () => {
    let tries = 0;

    stubApi(({ path }) => {
      if (path === ACCOUNT) {
        return { body: { email: "ada@example.com" }, status: 200 };
      }

      tries += 1;

      return { body: { _tag: "MailCredentialsRefused" }, status: 403 };
    });

    await renderRoutes({ "/": Mail });

    await expect
      .element(page.getByText(/Could not load your messages/u))
      .toBeVisible();
    expect(tries).toBe(1);
  });
});

describe("MailPage, offline", () => {
  it("says the messages are not available offline", async () => {
    stubApi(() => unreachable);

    await renderRoutes({ "/": Mail });

    await expect.element(page.getByText("Not available offline")).toBeVisible();
  });
});

describe(MessagePage, () => {
  it("shows the sender's HTML where its scripts cannot run or reach the app", async () => {
    stubApi(() => ({
      body: {
        ...invoice,
        attachments: ["invoice.pdf"],
        html: "<p>Merci</p><script>parent.document.title = 'owned'</script>",
        text: null,
        to: [],
      },
      status: 200,
    }));
    await renderRoutes({ "/": Invoice });

    await expect
      .element(page.getByText("Attachments: invoice.pdf"))
      .toBeVisible();

    const frame = page.getByTitle("Content of the message");

    await expect
      .element(frame)
      .toHaveAttribute("sandbox", expect.not.stringMatching(/script|origin/u));
    await expect
      .element(frame)
      .toHaveAttribute("srcdoc", expect.stringContaining("Merci"));
    expect(document.title).not.toBe("owned");
  });
});
