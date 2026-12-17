import { onlineManager } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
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
  renderSettings,
  stubAccounts,
  stubMail,
} from "#/lib/test-mail.tsx";
import { heldBack } from "#/lib/test-utils.tsx";
import { worker } from "#/lib/test-worker.ts";
import { keptSignature } from "#/modules/compose/signature.ts";
import { setLabelColor } from "#/modules/mail/label-colors.ts";
import { ToastPositionPicker } from "#/modules/preferences/toast-position-picker.tsx";
import { AccountSetting } from "#/modules/settings/account-setting.tsx";
import { LookSettings } from "#/modules/settings/look-settings.tsx";
import { PictureSetting } from "#/modules/settings/picture-setting.tsx";
import { SettingsDialog } from "#/modules/settings/settings-dialog.tsx";

const WIDTH = 1440;
const TALL = 900;

const PICTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

const engineer = { address: "zoe@example.com", name: "Zoe" };

const initialOfGrace = page.getByText("G", { exact: true });
const initialOfZoe = page.getByText("Z", { exact: true });

const body = page.getByRole("textbox", { exact: true, name: "Message" });
const composer = page.getByRole("dialog");

const sign = async () => {
  await renderSettings("writing");
  await userEvent.click(page.getByRole("textbox", { name: "Signature" }));
  await userEvent.keyboard("Ada{Enter}Analytical Engines");
  await cleanup();
};

describe(SettingsDialog, () => {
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
    await renderSettings("reading");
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

  it("asks for the pictures of senders only once told to, and keeps the initial without one", async () => {
    const asked: string[] = [];

    await stubMail(
      undefined,
      new Map([
        [
          `${CONVERSATIONS}/2`,
          {
            folders: ["inbox"],
            id: "2",
            messages: [{ ...message, from: engineer }],
            subject: "Lunch",
          },
        ],
      ])
    );
    worker.use(
      http.get("*/api/mail/sender-picture", ({ request }) => {
        const { search } = new URL(request.url);
        asked.push(search);

        return search.includes("grace")
          ? new HttpResponse(PICTURE, {
              headers: { "content-type": "image/svg+xml" },
            })
          : new HttpResponse(null, { status: 204 });
      })
    );

    await renderMail(`${MAILBOX}/inbox/1`);
    await expect.element(initialOfGrace).toBeVisible();
    await cleanup();
    expect(asked).toStrictEqual([]);

    await renderSettings("reading");
    await userEvent.click(
      page.getByRole("switch", { name: "Pictures of senders" })
    );
    await cleanup();

    await renderMail(`${MAILBOX}/inbox/1`);
    await expect
      .element(page.getByTitle("Content of the message"))
      .toBeVisible();
    await expect.element(initialOfGrace).not.toBeInTheDocument();
    expect(asked).toStrictEqual([
      "?account=ada%40example.com&address=grace%40example.com&authenticated=true",
    ]);
    await cleanup();

    await renderMail(`${MAILBOX}/inbox/2`);
    await expect
      .element(initialOfZoe)
      .toHaveAttribute("data-loading-status", "error");
    await expect.element(initialOfZoe).toBeVisible();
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
    await renderSettings("appearance");
    await expect.element(choice("Neutral")).toBeChecked();
    await expect.element(reset).not.toBeInTheDocument();

    await choice("Violet").click();
    await choice("Rounded").click();
    expect(shownLook()).toStrictEqual({ accent: "violet", corners: "rounded" });

    await cleanup();
    await renderSettings("appearance");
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
    await renderSettings("notifications", { toasts: true });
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
    await renderSettings("notifications", { toasts: true });
    await expect.element(choice("Top right")).toBeChecked();
    await expect
      .poll(() => quadrantOf(shown.element()))
      .toStrictEqual({ x: "right", y: "top" });
  });
});

const ACCOUNT_SETTINGS = `${MAILBOX}/inbox?settings=account`;

const LINK = "https://pictures.example/ada";
const PAGE = "https://pictures.example/page";
const GONE = "https://pictures.example/gone";

const WIDE = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100">
  <rect width="300" height="100" fill="#f00"/>
  <rect x="100" width="100" height="100" fill="#0f0"/>
</svg>`;

const stubPictures = (until?: Promise<void>) => {
  const asked: string[] = [];

  worker.use(
    http.get("https://pictures.example/*", async ({ request }) => {
      asked.push(request.url);
      await until;

      if (request.url === GONE) {
        return Response.error();
      }

      return request.url === PAGE
        ? new Response("<p>Hello</p>", {
            headers: { "content-type": "text/html" },
          })
        : new Response(WIDE, { headers: { "content-type": "image/svg+xml" } });
    })
  );

  return asked;
};

const linkOf = (email: string) =>
  page.getByRole("textbox", { name: `Link of the picture of ${email}` });

const saveOf = (email: string) =>
  page.getByRole("button", { name: `Save the picture of ${email}` });

const savePicture = async (email: string, link: string) => {
  await userEvent.fill(linkOf(email), link);
  await saveOf(email).click();
};

const removeOf = (email: string) =>
  page.getByRole("button", { name: `Remove the picture of ${email}` });

const keptPicture = (email: string) => localStorage.getItem(`picture:${email}`);

const currentPicture = () =>
  page
    .getByRole("button", { name: `Account ${me.address}` })
    .element()
    .querySelector("img");

const looksOf = async (image: HTMLImageElement) => {
  await image.decode();

  const { naturalHeight: height, naturalWidth: width } = image;
  const context = new OffscreenCanvas(width, height).getContext("2d");
  context?.drawImage(image, 0, 0);

  const [red = 0, green = 0] =
    context?.getImageData(1, height / 2, 1, 1).data ?? [];

  return { height, isGreen: green > 200 && red < 50, width };
};

describe(PictureSetting, () => {
  it("shows the center of the picture in the mail, and asks its host once", async () => {
    await stubAccounts();
    const asked = stubPictures();
    const router = await renderMail(ACCOUNT_SETTINGS);

    await savePicture(me.address, ` ${LINK} `);
    await expect.element(page.getByText("Picture saved")).toBeVisible();

    await router.navigate({
      params: { account: me.address, folder: "inbox" },
      to: "/mail/u/$account/$folder",
    });
    await expect.poll(currentPicture).not.toBeNull();

    const picture = currentPicture();
    expect(picture && (await looksOf(picture))).toStrictEqual({
      height: 100,
      isGreen: true,
      width: 100,
    });
    expect(asked).toStrictEqual([LINK]);
  });

  it.each([
    ["is not https", "http://pictures.example/ada", /starts with https/u],
    ["is no link", "ada", /starts with https/u],
    ["gives no image", PAGE, /could not get a picture/u],
    ["gives nothing", GONE, /could not get a picture/u],
  ])(
    "refuses a link that %s, and keeps the picture there",
    async (_case, link, reason) => {
      await stubAccounts();
      stubPictures();
      await renderMail(ACCOUNT_SETTINGS);
      await savePicture(me.address, LINK);
      await expect.element(removeOf(me.address)).toBeVisible();
      const before = keptPicture(me.address);

      await savePicture(me.address, link);

      await expect
        .element(linkOf(me.address))
        .toHaveAccessibleDescription(reason);
      expect(keptPicture(me.address)).toBe(before);
    }
  );

  it.each([
    ["gives a picture", `${LINK}?late`],
    ["fails", GONE],
  ])(
    "removes the picture, and ignores a link still loading that then %s",
    async (_case, late) => {
      await stubAccounts();
      stubPictures();
      await renderMail(ACCOUNT_SETTINGS);
      await savePicture(me.address, LINK);
      await expect.element(removeOf(me.address)).toBeVisible();

      const host = heldBack();
      stubPictures(host.until);
      await savePicture(me.address, late);
      await expect.element(saveOf(me.address)).toBeDisabled();
      await removeOf(me.address).click();
      await expect.element(linkOf(me.address)).toHaveFocus();
      expect(keptPicture(me.address)).toBeNull();

      stubPictures();
      await savePicture(me.address, `${LINK}?next`);
      await expect.element(removeOf(me.address)).toBeVisible();
      const next = keptPicture(me.address);
      host.letGo();
      await savePicture(engines, LINK);
      await expect.element(removeOf(engines)).toBeVisible();

      expect([
        keptPicture(me.address),
        linkOf(me.address).element().getAttribute("aria-invalid"),
      ]).toStrictEqual([next, "false"]);
    }
  );

  it("saves no link offline, and says so", async () => {
    onTestFinished(() => {
      onlineManager.setOnline(true);
    });
    await stubAccounts();
    const asked = stubPictures();
    await renderMail(ACCOUNT_SETTINGS);
    await expect
      .element(linkOf(me.address))
      .toHaveAccessibleDescription(/opens it once/u);
    onlineManager.setOnline(false);
    await expect
      .element(saveOf(me.address))
      .toHaveAccessibleDescription(/You are offline/u);
    await userEvent.fill(linkOf(me.address), LINK);
    await userEvent.keyboard("{Enter}");
    expect(asked).toStrictEqual([]);
  });
});

const settings = page.getByRole("dialog", { name: "Settings" });

const groups = settings.getByRole("navigation", { name: "Groups of settings" });

const groupLink = (name: string) => groups.getByRole("link", { name });

const askToDisconnect = async () => {
  await page.getByRole("button", { name: `Disconnect ${me.address}` }).click();

  return page.getByRole("alertdialog", { name: `Disconnect ${me.address}?` });
};

describe(AccountSetting, () => {
  it("forgets one account, its signature, its label colors and its picture, once confirmed, and leaves the other", async () => {
    const sent = await stubAccounts();
    stubPictures();
    setLabelColor(engines, "Work", "blue");
    const colorsElsewhere = localStorage.getItem("label-colors");
    setLabelColor(me.address, "Work", "red");
    const router = await renderMail(ACCOUNT_SETTINGS);
    await groupLink("Writing").click();
    await userEvent.fill(
      page.getByRole("textbox", { name: `Signature of ${me.address}` }),
      "Ada"
    );
    await userEvent.fill(
      page.getByRole("textbox", { name: `Signature of ${engines}` }),
      "Engines"
    );
    await groupLink("Accounts").click();
    await savePicture(me.address, LINK);
    await expect.element(removeOf(me.address)).toBeVisible();
    await savePicture(engines, LINK);
    await expect.element(removeOf(engines)).toBeVisible();

    const refused = await askToDisconnect();
    await refused.getByRole("button", { name: "Cancel" }).click();
    await expect.element(refused).not.toBeInTheDocument();
    expect(sent).toStrictEqual([]);
    expect(keptSignature(me.address)).toBe("<p>Ada</p>");

    const confirmed = await askToDisconnect();
    await confirmed.getByRole("button", { name: "Disconnect" }).click();

    await groupLink("Writing").click();
    await expect
      .element(page.getByRole("textbox", { exact: true, name: "Signature" }))
      .toHaveTextContent("Engines");
    expect(sent).toMatchObject([
      { path: ACCOUNTS, query: { account: me.address } },
    ]);
    expect(keptSignature(me.address)).toBe("");
    expect([
      localStorage.getItem("label-colors"),
      keptPicture(me.address),
      keptPicture(engines),
    ]).toStrictEqual([colorsElsewhere, null, expect.any(String)]);

    await router.navigate({
      params: { account: me.address, folder: "inbox" },
      to: "/mail/u/$account/$folder",
    });
    await expect
      .poll(() => router.state.location.pathname)
      .toBe(`/mail/u/${engines}/inbox`);
  });
});

const STORAGE_CHARS = 5 * 1024 * 1024;

const fillStorage = () => {
  const used = Object.entries(localStorage).join("").length;

  localStorage.setItem("filler", "x".repeat(STORAGE_CHARS - used - 10));
};

const PHONE = [390, 844] as const;

const accountMenu = page.getByRole("button", { name: `Account ${me.address}` });

const photos = page
  .getByRole("checkbox", { name: "Select the conversation" })
  .nth(2);

const openFromMenu = async () => {
  await accountMenu.click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect.element(settings).toBeVisible();
};

type Leave = (router: Awaited<ReturnType<typeof renderMail>>) => Promise<void>;

const pressOutside = async () => {
  await userEvent.click(document.body, { position: { x: 20, y: 400 } });
};

const WAYS_OUT = [
  [
    "the Close button",
    async () => {
      await settings.getByRole("button", { name: "Close" }).click();
    },
  ],
  [
    "Escape",
    async () => {
      await userEvent.keyboard("{Escape}");
    },
  ],
  [
    "Escape twice",
    async () => {
      await userEvent.keyboard("{Escape}{Escape}");
    },
  ],
  ["a press outside", pressOutside],
  [
    "Back",
    async (router) => {
      router.history.back();
      await Promise.resolve();
    },
  ],
] satisfies readonly (readonly [string, Leave])[];

describe("the settings over the mail", () => {
  it.each(WAYS_OUT)(
    "closes on %s, and gives the mail back as it was",
    async (_way, leave) => {
      await stubMail();
      const router = await renderMail(`${MAILBOX}/inbox?search=ada`);
      await page.getByRole("link", { name: /Lunch/u }).click();
      await photos.click();
      const { href } = router.state.location;

      const reading = page
        .getByRole("heading", { name: "Subject 2" })
        .element();

      await openFromMenu();
      await groupLink("Reading").click();
      await expect.poll(() => router.state.location.href).toMatch(/reading/u);
      await leave(router);

      await expect.element(settings).not.toBeInTheDocument();
      await expect.element(accountMenu).toHaveFocus();
      expect(router.state.location.href).toBe(href);
      expect(reading.isConnected).toBeTruthy();
      await expect.element(photos).toBeChecked();
    }
  );

  it.each(WAYS_OUT)(
    "opens again on Forward, and closes again on %s",
    async (_way, leave) => {
      await stubMail();
      const router = await renderMail();
      await expect.element(photos).toBeVisible();
      const { href } = router.state.location;
      await openFromMenu();

      await leave(router);
      await expect.element(settings).not.toBeInTheDocument();
      router.history.forward();
      await expect.element(settings).toBeVisible();
      await leave(router);

      await expect.element(settings).not.toBeInTheDocument();
      expect(router.state.location.href).toBe(href);
    }
  );

  it("stays in place when its address opened it, and closes there", async () => {
    await stubMail();
    const router = await renderMail(`${MAILBOX}/inbox/1?settings=writing`);
    await expect
      .element(groupLink("Writing"))
      .toHaveAttribute("aria-current", "page");

    await userEvent.keyboard("{Escape}");

    await expect.element(settings).not.toBeInTheDocument();
    expect(router.state.location.href).toBe(`${MAILBOX}/inbox/1`);
  });

  it.each(["nonsense", "1", "agents", ""])(
    "opens the first group for one it does not know: %s",
    async (group) => {
      await stubMail();
      await renderMail(`${MAILBOX}/inbox?settings=${group}`);

      await expect
        .element(groupLink("Accounts"))
        .toHaveAttribute("aria-current", "page");
      await expect
        .element(settings.getByRole("region", { name: "Accounts" }))
        .toBeVisible();
    }
  );

  it("keeps Escape for what is open in it", async () => {
    await stubAccounts();
    await renderMail(ACCOUNT_SETTINGS);
    const question = await askToDisconnect();
    await expect.element(question).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(settings).toBeVisible();

    await groupLink("Shortcuts").click();

    const archive = page.getByRole("button", {
      name: "Change the key of “Archive”",
    });

    await archive.click();
    await expect
      .element(archive)
      .toHaveAccessibleDescription("Type the new key");
    await userEvent.keyboard("{Escape}");
    await expect.element(archive).toHaveAccessibleDescription("E");
    await expect.element(settings).toBeVisible();

    await userEvent.keyboard("{Escape}");
    await expect.element(settings).not.toBeInTheDocument();
  });

  it("keeps a signature this device has no room for, in another group and once closed", async () => {
    await stubMail();
    await renderMail(`${MAILBOX}/inbox`);
    const signature = page.getByRole("textbox", { name: /^Signature/u });
    const refusal = settings.getByRole("alert").getByText(/no room/iu);
    await openFromMenu();
    fillStorage();
    await groupLink("Writing").click();
    await userEvent.click(signature);
    await userEvent.keyboard("Ada Lovelace");
    await expect.element(refusal).toBeVisible();

    await groupLink("Reading").click();
    await groupLink("Writing").click();
    await expect.element(signature).toHaveTextContent("Ada Lovelace");

    await userEvent.keyboard("{Escape}");
    await expect.element(settings).not.toBeInTheDocument();
    await openFromMenu();
    await groupLink("Writing").click();
    await expect.element(signature).toHaveTextContent("Ada Lovelace");
    await expect.element(refusal).toBeVisible();

    await userEvent.fill(signature, "");
  });

  it("leaves the mail behind to itself", async () => {
    const sent = await stubMail();
    const router = await renderMail(`${MAILBOX}/inbox/1`);
    await expect
      .element(page.getByTitle("Content of the message"))
      .toBeVisible();
    await openFromMenu();
    sent.length = 0;
    const { href } = router.state.location;

    await userEvent.keyboard("ejcgt?");

    expect(sent).toStrictEqual([]);
    expect(router.state.location.href).toBe(href);
    await expect.element(page.getByRole("dialog")).toHaveLength(1);
  });

  it("keeps a message being written as it was, behind", async () => {
    await stubMail();
    await renderMail();
    await page.getByRole("button", { name: "New message" }).first().click();
    await userEvent.click(body);
    await userEvent.keyboard("Dear Grace");

    await openFromMenu();
    await userEvent.keyboard("{Escape}");

    await expect.element(settings).not.toBeInTheDocument();
    await expect.element(body).toHaveTextContent("Dear Grace");
  });

  it("stays over a message given back after a reload, and closes first", async () => {
    await stubMail();
    await renderMail();
    await page.getByRole("button", { name: "New message" }).first().click();
    await userEvent.click(body);
    await userEvent.keyboard("Dear Grace");
    await cleanup();

    await renderMail(`${MAILBOX}/inbox?settings=reading`);
    await settings.getByRole("switch", { name: "Group forums" }).click();
    await userEvent.keyboard("{Escape}");

    await expect.element(settings).not.toBeInTheDocument();
    await expect.element(body).toHaveTextContent("Dear Grace");
    await userEvent.click(body);
    await userEvent.keyboard("{Escape}");
    await expect.element(body).not.toBeInTheDocument();
  });

  it("stays over the connect page with no account, and goes there to add one", async () => {
    await stubMail(undefined, new Map([[ACCOUNTS, []]]));
    const router = await renderMail("/mail/inbox?settings=account");
    await expect
      .poll(() => router.state.location.href)
      .toBe("/connect?settings=account");
    await settings.getByRole("link", { name: "Add an account" }).click();

    await expect.element(settings).not.toBeInTheDocument();
    expect(router.state.location.href).toBe("/connect");

    router.history.back();
    await expect.element(settings).toBeVisible();
  });

  it("shows a phone the groups, then one, and the way back", async () => {
    await stubMail();
    await page.viewport(...PHONE);
    await renderMail(`${MAILBOX}/inbox?settings=groups`);
    const reading = settings.getByRole("region", { name: "Reading" });

    const back = settings.getByRole("link", {
      name: "Back to the groups of settings",
    });

    await expect.element(groups).toBeVisible();
    await expect.element(back).not.toBeInTheDocument();

    groupLink("Reading").element().focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(reading).toBeVisible();
    await expect.element(groups).not.toBeInTheDocument();
    await expect
      .element(settings.getByRole("heading", { name: "Reading" }))
      .toHaveFocus();

    await back.click();
    await expect.element(reading).not.toBeInTheDocument();
    await expect.element(groupLink("Reading")).toHaveFocus();
  });
});
