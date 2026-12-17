import { Deferred, Effect } from "effect";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { engines, me, renderMail, stubAccounts } from "#/lib/test-mail.tsx";
import { AccountMenu } from "#/modules/accounts/account-menu.tsx";
import { AccountRefused } from "#/modules/accounts/account-refused.tsx";
import { AccountShortcuts } from "#/modules/accounts/account-shortcuts.tsx";
import { LastMailbox } from "#/modules/accounts/last-mailbox.tsx";
import { keptDraft } from "#/modules/compose/kept-draft.ts";

const ENGINES_INBOX = `/mail/u/${engines}/inbox`;

const DONE = 204;
const FAILED = 502;

const row = (subject: string) =>
  page.getByRole("link", { name: new RegExp(`Grace Hopper.*${subject}`, "u") });

const currentAccount = (email: string) =>
  page.getByRole("button", { name: `Account ${email}` });

const body = page.getByRole("textbox", { exact: true, name: "Message" });

const heldBack = () => {
  const answered = Effect.runSync(Deferred.make<null>());

  const letGo = () => {
    Effect.runSync(Deferred.succeed(answered, null));
  };

  onTestFinished(letGo);

  return {
    letGo,
    until: Effect.runPromise(Effect.asVoid(Deferred.await(answered))),
  };
};

const composer = page.getByRole("dialog");

const switchTo = async (digit: number) => {
  await userEvent.keyboard(
    `{ControlOrMeta>}{Shift>}${digit}{/Shift}{/ControlOrMeta}`
  );
};

describe(AccountMenu, () => {
  it("goes to another account without a glimpse of the one left", async () => {
    const gmail = heldBack();
    await stubAccounts({ held: new Map([[engines, gmail.until]]) });
    const router = await renderMail();
    await expect.element(row("Invoice")).toBeVisible();

    await userEvent.click(currentAccount(me.address));
    await userEvent.click(page.getByRole("menuitem", { name: engines }));
    await expect.poll(() => router.state.location.pathname).toBe(ENGINES_INBOX);

    await expect.element(currentAccount(engines)).toBeVisible();
    await expect.element(row("Invoice")).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("link", { name: /Bills/u }))
      .not.toBeInTheDocument();

    gmail.letGo();
    await expect.element(row("Payroll")).toBeVisible();
    await expect.poll(() => document.title).toContain("(2)");
  });
});

describe(AccountShortcuts, () => {
  it("shows an account already seen at once, while Gmail is silent", async () => {
    const held = new Map<string, Promise<void>>();
    await stubAccounts({ held });
    await renderMail();
    await expect.element(row("Invoice")).toBeVisible();
    await switchTo(2);
    await expect.element(row("Payroll")).toBeVisible();

    const gmail = heldBack();
    held.set(me.address, gmail.until);
    await switchTo(1);

    await expect.element(row("Invoice")).toBeVisible();
    await expect.element(row("Payroll")).not.toBeInTheDocument();
  });
});

describe("a message", () => {
  it("leaves from the account it was written in, also once another is shown and its send has failed", async () => {
    const answers = [FAILED, DONE];

    const sent = await stubAccounts({
      send: () => ({ status: answers.shift() ?? DONE }),
    });

    await renderMail();
    await expect.element(row("Invoice")).toBeVisible();

    await userEvent.keyboard("c");
    await userEvent.keyboard("grace@example.com,");
    await userEvent.click(body);
    await userEvent.keyboard("Hello");
    await userEvent.click(page.getByRole("button", { name: "Send" }));
    await expect.element(composer).not.toBeInTheDocument();
    await switchTo(2);
    await expect.element(row("Payroll")).toBeVisible();

    const sendNow = page
      .getByRole("listitem")
      .filter({ hasText: "Sending" })
      .getByRole("button", { name: "Close" });

    await userEvent.click(sendNow);

    await expect.element(body).toHaveTextContent("Hello");
    await expect.element(composer.getByText(me.address)).toBeVisible();

    await expect.element(sendNow).not.toBeInTheDocument();

    await userEvent.click(
      page.getByRole("button", { exact: true, name: "Send" })
    );
    await userEvent.click(sendNow);
    await expect.element(page.getByText("Message sent")).toBeVisible();

    expect(sent.map(({ query }) => query)).toStrictEqual([
      { account: me.address },
      { account: me.address },
    ]);
  });
});

describe(LastMailbox, () => {
  it("opens an old link on the last account used", async () => {
    await stubAccounts();
    const router = await renderMail(ENGINES_INBOX);
    await expect.element(row("Payroll")).toBeVisible();

    await router.navigate({
      params: { folder: "inbox" },
      to: "/mail/$folder",
    });

    await expect.poll(() => router.state.location.pathname).toBe(ENGINES_INBOX);
  });

  it("gives the account connected before there were several what this device kept for it", async () => {
    localStorage.setItem("signature", "Ada of old");
    localStorage.setItem(
      "compose-draft",
      JSON.stringify({
        draft: {
          bcc: [],
          cc: [],
          forwarded: [],
          html: "<p>Not yet</p>",
          id: "7f0e1a52-8c14-4a52-9f0e-0f5a3c1f2b11",
          inReplyTo: null,
          quote: "",
          references: [],
          replaces: null,
          subject: "",
          to: [],
        },
        email: me.address,
      })
    );
    await stubAccounts();
    await renderMail("/mail/inbox");

    await expect.element(body).toHaveTextContent("Not yet");
    expect(keptDraft(engines)).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect.element(composer).not.toBeInTheDocument();

    await userEvent.keyboard("c");
    await expect.element(body).toHaveTextContent("Ada of old");
  });
});

describe(AccountRefused, () => {
  it("offers to connect the account again, while the other works", async () => {
    await stubAccounts({ refused: engines });
    await renderMail(ENGINES_INBOX);

    await expect
      .element(page.getByRole("link", { name: "Reconnect" }))
      .toHaveAttribute("href", expect.stringContaining("/connect?account="));

    await switchTo(1);

    await expect.element(row("Invoice")).toBeVisible();
  });
});
