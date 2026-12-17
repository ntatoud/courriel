import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import { toast } from "@courriel/ui/toast";

import {
  MAILBOX,
  ACCOUNTS,
  CONVERSATIONS,
  engines,
  me,
  message,
  renderMail,
  stubAccounts,
  stubMail,
} from "#/lib/test-mail.tsx";
import { renderRoutes } from "#/lib/test-utils.tsx";
import { keptSignature } from "#/modules/compose/signature.ts";
import { setLabelColor } from "#/modules/mail/label-colors.ts";
import { ToastPositionPicker } from "#/modules/preferences/toast-position-picker.tsx";
import { AccountSetting } from "#/modules/settings/account-setting.tsx";
import { LookSettings } from "#/modules/settings/look-settings.tsx";
import { SettingsNav } from "#/modules/settings/settings-nav.tsx";
import { SettingsPage } from "#/modules/settings/settings-page.tsx";

const WIDTH = 1440;
const TALL = 900;

const body = page.getByRole("textbox", { exact: true, name: "Message" });
const composer = page.getByRole("dialog");

const sign = async () => {
  await renderRoutes({ "/": SettingsPage });
  await userEvent.fill(
    page.getByRole("textbox", { name: "Signature" }),
    "Ada\nAnalytical Engines"
  );
  await cleanup();
};

describe(SettingsPage, () => {
  it("signs a new message and a reply, and keeps no draft of a signature alone", async () => {
    const sent = await stubMail();
    await sign();
    await renderMail(`${MAILBOX}/inbox/1`);

    await expect
      .element(page.getByRole("button", { exact: true, name: "Reply" }))
      .toBeVisible();
    await userEvent.keyboard("r");
    await expect.element(body).toHaveTextContent("AdaAnalytical Engines");
    await userEvent.keyboard("{Escape}");
    await expect.element(composer).not.toBeInTheDocument();

    await userEvent.keyboard("c");
    await expect.element(body).toHaveTextContent("AdaAnalytical Engines");
    await userEvent.click(body);
    await userEvent.keyboard("x{Backspace}{Escape}");
    await expect.element(composer).not.toBeInTheDocument();

    expect(sent.filter(({ path }) => path.includes("drafts"))).toStrictEqual(
      []
    );
  });

  it("holds back the images of the web until asked", async () => {
    await stubMail(
      undefined,
      new Map([
        [
          `${CONVERSATIONS}/1`,
          {
            folders: ["inbox"],
            id: "1",
            messages: [
              { ...message, html: '<img src="https://track.example/1.gif">' },
            ],
            subject: "Invoice",
          },
        ],
      ])
    );
    await renderRoutes({ "/": SettingsPage });
    await userEvent.click(
      page.getByRole("switch", { name: "Images in messages" })
    );
    await cleanup();
    await renderMail(`${MAILBOX}/inbox/1`);

    const frame = page.getByTitle("Content of the message");
    await expect
      .element(frame)
      .toHaveAttribute("srcdoc", expect.stringContaining("img-src data:;"));
    await userEvent.click(page.getByRole("button", { name: "Show images" }));

    await expect
      .element(frame)
      .toHaveAttribute(
        "srcdoc",
        expect.stringContaining("img-src data: https:;")
      );
  });
});

const choice = (name: string) => page.getByRole("radio", { name });

const reset = page.getByRole("button", { name: "Back to the default look" });

const shownLook = () => {
  const { accent, corners } = document.documentElement.dataset;

  return { accent, corners };
};

describe(LookSettings, () => {
  it("keeps the look chosen until the User goes back to the default", async () => {
    await stubMail();
    await renderRoutes({ "/": SettingsPage });
    await expect.element(choice("Neutral")).toBeChecked();
    await expect.element(reset).not.toBeInTheDocument();

    await choice("Violet").click();
    await choice("Rounded").click();
    expect(shownLook()).toStrictEqual({ accent: "violet", corners: "rounded" });

    await cleanup();
    await renderRoutes({ "/": SettingsPage });
    await expect.element(choice("Violet")).toBeChecked();
    await expect.element(choice("Rounded")).toBeChecked();

    await reset.click();
    expect(shownLook()).toStrictEqual({ accent: "neutral", corners: "square" });
    await expect.element(choice("Neutral")).toHaveFocus();
    await expect.element(choice("Square")).toBeChecked();
    await expect.element(reset).not.toBeInTheDocument();
  });
});

const quadrantOf = (element: Element) => {
  const { bottom, left, right, top } = element.getBoundingClientRect();

  return {
    x: (left + right) / 2 < innerWidth / 2 ? "left" : "right",
    y: (top + bottom) / 2 < innerHeight / 2 ? "top" : "bottom",
  };
};

describe(ToastPositionPicker, () => {
  it("shows the toasts where the User chose, also after loading the page again", async () => {
    await stubMail();
    await page.viewport(WIDTH, TALL);
    await renderRoutes({ "/": SettingsPage }, { toasts: true });
    await expect.element(choice("Bottom left")).toBeChecked();
    toast("Archived");
    const shown = page.getByRole("listitem", { name: "Archived" });
    await expect
      .poll(() => quadrantOf(shown.element()))
      .toStrictEqual({ x: "left", y: "bottom" });

    await choice("Top right").click();
    await expect
      .poll(() => quadrantOf(shown.element()))
      .toStrictEqual({ x: "right", y: "top" });

    await cleanup();
    await renderRoutes({ "/": SettingsPage }, { toasts: true });
    await expect.element(choice("Top right")).toBeChecked();
    await expect
      .poll(() => quadrantOf(shown.element()))
      .toStrictEqual({ x: "right", y: "top" });
  });
});

const askToDisconnect = async () => {
  await page.getByRole("button", { name: `Disconnect ${me.address}` }).click();

  return page.getByRole("alertdialog", { name: `Disconnect ${me.address}?` });
};

describe(AccountSetting, () => {
  it("forgets one account, its signature and its label colors, once confirmed, and leaves the other", async () => {
    const sent = await stubAccounts();
    setLabelColor(engines, "Work", "blue");
    const colorsElsewhere = localStorage.getItem("label-colors");
    setLabelColor(me.address, "Work", "red");
    const router = await renderMail("/settings");
    await userEvent.fill(
      page.getByRole("textbox", { name: `Signature of ${me.address}` }),
      "Ada"
    );
    await userEvent.fill(
      page.getByRole("textbox", { name: `Signature of ${engines}` }),
      "Engines"
    );

    const refused = await askToDisconnect();
    await refused.getByRole("button", { name: "Cancel" }).click();
    await expect.element(refused).not.toBeInTheDocument();
    expect(sent).toStrictEqual([]);
    expect(keptSignature(me.address)).toBe("Ada");

    const confirmed = await askToDisconnect();
    await confirmed.getByRole("button", { name: "Disconnect" }).click();

    await expect
      .element(page.getByRole("textbox", { exact: true, name: "Signature" }))
      .toHaveValue("Engines");
    expect(sent).toMatchObject([
      { path: ACCOUNTS, query: { account: me.address } },
    ]);
    expect(keptSignature(me.address)).toBe("");
    expect(localStorage.getItem("label-colors")).toBe(colorsElsewhere);

    await router.navigate({
      params: { account: me.address, folder: "inbox" },
      to: "/mail/u/$account/$folder",
    });
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`/mail/u/${engines}/inbox`);
  });
});

const groups = page.getByRole("navigation", { name: "Groups of settings" });

const markedGroup = () =>
  groups.element().querySelector("[aria-current=true]")?.textContent;

const follow = async (name: string) => {
  groups.getByRole("link", { name }).element().focus();
  await userEvent.keyboard("{Enter}");
};

describe(SettingsNav, () => {
  it.each([
    "Accounts",
    "Appearance",
    "Reading",
    "Writing",
    "Notifications",
    "Shortcuts",
  ])(
    "marks %s once its link is followed, until the page scrolls away",
    async (name) => {
      onTestFinished(() => {
        history.replaceState(history.state, "", location.pathname);
      });
      await stubMail();
      await page.viewport(WIDTH, TALL);
      await renderRoutes({ "/": SettingsPage });

      await follow(name);
      await expect.poll(markedGroup).toBe(name);

      window.scrollTo(0, document.documentElement.scrollHeight);
      window.scrollTo(0, 0);
      await expect.poll(markedGroup).toBe("Accounts");

      window.scrollTo(0, document.documentElement.scrollHeight);
      await expect.poll(markedGroup).toBe("Shortcuts");

      await follow(name);
      await expect.poll(markedGroup).toBe(name);
    }
  );
});
