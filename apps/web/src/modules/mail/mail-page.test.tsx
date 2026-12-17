import { onlineManager } from "@tanstack/react-query";
import { Deferred, Effect } from "effect";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { cdp, page, userEvent } from "vite-plus/test/browser";

import {
  MAILBOX,
  ACCOUNTS,
  answers,
  bills,
  CONVERSATIONS,
  grace,
  me,
  message,
  renderMail,
  summary,
} from "#/lib/test-mail.tsx";
import { heldBack, pngFile, stubApi, unreachable } from "#/lib/test-utils.tsx";
import type { SentRequest } from "#/lib/test-utils.tsx";
import { ConversationPage } from "#/modules/mail/conversation-page.tsx";
import { MailPage } from "#/modules/mail/mail-page.tsx";

const PHONE = [390, 844] as const;

const stubConversation = (
  messages: () => readonly object[],
  fileOf: (
    part: string
  ) => { readonly file: Blob } | { readonly status: number } = () => ({
    status: 404,
  })
) => {
  stubApi(({ path }) => {
    const [, part] = path.split("/attachments/");

    if (part !== undefined) {
      return fileOf(part);
    }

    return {
      body:
        path === `${CONVERSATIONS}/900`
          ? {
              folders: ["inbox"],
              id: "900",
              messages: messages(),
              subject: "Invoice",
            }
          : answers.get(path),
      status: 200,
    };
  });
};

const image = (name: string, part: string, size: number) => ({
  name,
  part,
  size,
  type: "image/png",
});

const view = (name: string) =>
  page.getByRole("button", { name: `View ${name}` });

const drawn = (name: string) =>
  view(name).element().querySelector("img")?.naturalWidth;

const openMessage = async (parts: {
  readonly from?: typeof me;
  readonly replyTo?: readonly (typeof me)[];
  readonly to?: readonly (typeof me)[];
}) => {
  stubConversation(() => [{ ...message, ...parts }]);
  await renderMail(`${MAILBOX}/inbox/900`);
};

const DESKTOP = [1280, 800] as const;

const DARKER_THAN = 110;
const LIGHTER_THAN = 145;
const BORDER_LIFT = 20;

const brightness = (layers: readonly string[]) => {
  const canvas = new OffscreenCanvas(1, 1).getContext("2d");

  if (canvas === null) {
    throw new Error("No 2d canvas to read a color from.");
  }

  for (const layer of layers) {
    canvas.fillStyle = layer;
    canvas.fillRect(0, 0, 1, 1);
  }

  const [red = 0, green = 0, blue = 0] = canvas.getImageData(0, 0, 1, 1).data;

  return 0.299 * red + 0.587 * green + 0.114 * blue;
};

const backgroundsUnder = (element: Element | null): readonly string[] =>
  element === null
    ? []
    : [
        ...backgroundsUnder(
          element.parentElement ??
            element.ownerDocument.defaultView?.frameElement ??
            null
        ),
        getComputedStyle(element).backgroundColor,
      ];

const preferOnDevice = async (value: "dark" | "light") => {
  await cdp().send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-color-scheme", value }],
  });
};

const drawMessage = async (scheme: "dark" | "light", html: string) => {
  await cookieStore.set("color-scheme", scheme);
  stubConversation(() => [{ ...message, html }]);
  await renderMail(`${MAILBOX}/inbox/900`);

  const frame = page.getByTitle("Content of the message");
  await expect
    .element(page.frameLocator(frame).getByText("Merci"))
    .toBeVisible();

  const text = document
    .querySelector("iframe")
    ?.contentDocument?.querySelector("p, font, td:not(:has(p, font))");

  if (!text) {
    throw new Error("The message shows no text.");
  }

  const { backgroundImage, borderTopColor, color } = getComputedStyle(text);

  return {
    backgrounds: backgroundsUnder(text),
    border: borderTopColor,
    color,
    image: backgroundImage,
  };
};

const linus = { address: "linus@example.com", name: "Linus" };

const sized = (
  from: typeof me,
  height: number,
  { draft = false, uid }: { readonly draft?: boolean; readonly uid: number }
) => ({
  ...message,
  attachments: [],
  draft,
  from,
  html: `<p style="height:${String(height)}px">Booked</p>`,
  uid,
  unread: false,
});

const fittedHeights = () =>
  [...document.querySelectorAll<HTMLIFrameElement>("article iframe")].map(
    ({ clientHeight, contentDocument }) =>
      contentDocument?.documentElement.scrollHeight === clientHeight
        ? contentDocument.querySelector("p")?.clientHeight
        : undefined
  );

const names = () =>
  page
    .getByRole("button", { name: /^(?:Hide|Show) the message from/u })
    .elements()
    .map(({ ariaLabel }) => ariaLabel?.replace(" the message from", ""));

const openConversation = async (
  before: readonly ReturnType<typeof sized>[]
) => {
  await page.viewport(...DESKTOP);

  const oldest = sized(linus, 100, { uid: 900 });
  let messages = [oldest, ...before];

  stubConversation(() => messages);

  return {
    deliver: (after: typeof before) => {
      messages = [oldest, ...after];
    },
    router: await renderMail(`${MAILBOX}/inbox/900`),
  };
};

const scrollToEnd = async () => {
  const scrolled = Effect.runSync(Deferred.make<undefined>());
  const scroller = document.querySelector("[data-slot=conversation]");

  scroller?.addEventListener("scroll", () => {
    Effect.runSync(Deferred.succeed(scrolled, undefined));
  });
  scroller?.scrollTo({ top: scroller.scrollHeight });
  await Effect.runPromise(Deferred.await(scrolled));
};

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

  it("says it is offline without moving the list, and while conversations are selected on a phone", async () => {
    await page.viewport(...PHONE);
    stubApi(({ path }) => ({ body: answers.get(path), status: 200 }));
    await renderMail();

    const invoice = page.getByRole("link", { name: /Invoice/u });
    const write = page.getByRole("button", { name: "New message" });
    const offline = page.getByText("Offline", { exact: true });
    await expect.element(invoice).toBeVisible();
    await expect.element(write).toBeVisible();
    const before = invoice.element().getBoundingClientRect();

    onlineManager.setOnline(false);
    onTestFinished(() => {
      onlineManager.setOnline(true);
    });

    await expect.element(offline).toBeVisible();
    expect(invoice.element().getBoundingClientRect()).toStrictEqual(before);

    await userEvent.hover(invoice);
    await userEvent.click(
      page.getByRole("checkbox", { name: "Select the conversation" }).first()
    );

    await expect.element(write).not.toBeInTheDocument();
    await expect.element(offline).toBeInTheDocument();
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

  it.each([
    ["nothing", "<p>Merci</p>"],
    ["a style", '<p style="background:#fff;color:#222">Merci</p>'],
    [
      "a style sheet",
      "<style>@media all{p{background:white;color:rgb(0,0,0)!important}}</style><p>Merci</p>",
    ],
    [
      "attributes",
      '<table><tr><td bgcolor="f4f4f4"><font color="#333333">Merci</font></td></tr></table>',
    ],
    ["dark colors", '<p style="background:#111;color:#eee">Merci</p>'],
    [
      "variables",
      "<style>:root{--ink:#111;--paper:#fff}p{background:var(--paper);color:var(--ink)}</style><p>Merci</p>",
    ],
    [
      "a color-scheme of its own",
      '<style>:root{color-scheme:light only!important}</style><p style="color-scheme:light;background:#fff;color:#222">Merci</p>',
    ],
    [
      "a reset of every property",
      '<style>:root{all:initial!important}</style><div style="all:initial"><p style="background:#fff;color:#222">Merci</p></div>',
    ],
    [
      "attributes with spaces",
      '<table><tr><td bgcolor="#ffffff "><font color=" #000000 ">Merci</font></td></tr></table>',
    ],
    [
      "attributes of an odd length",
      '<table><tr><td bgcolor="#fffff"><font color="#00">Merci</font></td></tr></table>',
    ],
    [
      "dark colors of its own",
      "<style>p{background:#fff;color:#000}@media (prefers-color-scheme: dark){p{background:#101010;color:#fafafa}}</style><p>Merci</p>",
    ],
  ])(
    "draws light text on a dark ground in the dark for a message colored by %s",
    async (_by, html) => {
      const { backgrounds, color } = await drawMessage("dark", html);

      expect(brightness([color])).toBeGreaterThan(LIGHTER_THAN);
      expect(brightness(backgrounds)).toBeLessThan(DARKER_THAN);
    }
  );

  it.each([
    ["a style", '<p style="border:1px solid #111">Merci</p>'],
    ["a style without spaces", '<p style="border:1px solid#111">Merci</p>'],
    [
      "a variable",
      "<style>p{--i:#111;border:1px solid var(--i)}</style><p>Merci</p>",
    ],
    [
      "an attribute",
      '<table border="1" bordercolor="#000000"><tr><td>Merci</td></tr></table>',
    ],
  ])(
    "keeps a dark border apart from the card in the dark, set by %s",
    async (_by, html) => {
      const { backgrounds, border, color } = await drawMessage("dark", html);

      expect(border).not.toBe(color);
      expect(brightness([border])).toBeGreaterThan(
        brightness(backgrounds) + BORDER_LIFT
      );
    }
  );

  it.each([
    [
      "an image",
      "<style>:root{--i:url(data:image/gif;base64,R0lGODlhAQABAAAAACw=)}p{background:var(--i) #fff}</style><p>Merci</p>",
      "data:image/gif",
    ],
    [
      "a default of its own",
      '<style>@property --i{syntax:"<color>";inherits:false;initial-value:#f97316}p{background:var(--i)}</style><p>Merci</p>',
      "none",
    ],
    [
      "a default that is no color",
      '<style>@property --i{syntax:"<length-percentage>";inherits:false;initial-value:0%}p{background:linear-gradient(red var(--i),blue) #fff}</style><p>Merci</p>',
      "linear-gradient",
    ],
    [
      "a color set over its default",
      '<style>@property --i{syntax:"<color>";inherits:false;initial-value:transparent}p{--i:#fff;background:var(--i)}</style><p>Merci</p>',
      "none",
    ],
    [
      "a part of a color",
      "<style>:root{--i:255,255,255}p{background:rgba(var(--i),1)}</style><p>Merci</p>",
      "none",
    ],
  ])(
    "keeps a background in the dark when its variable names %s",
    async (_by, html, named) => {
      const { backgrounds, image: drawnImage } = await drawMessage(
        "dark",
        html
      );

      expect(drawnImage).toContain(named);
      expect(backgrounds.at(-1)).not.toBe("rgba(0, 0, 0, 0)");
    }
  );

  it("opens a message whose style would hold the app for minutes", async () => {
    const endless = `p{background:${"url(a)".repeat(40)}{`;

    const { color } = await drawMessage(
      "dark",
      `<style>${endless}</style><p style="color:#222">Merci</p>`
    );

    expect(brightness([color])).toBeGreaterThan(LIGHTER_THAN);
  });

  it("keeps the colors of a message in the light, whatever the device prefers", async () => {
    onTestFinished(async () => {
      await preferOnDevice("light");
    });
    await preferOnDevice("dark");

    const { backgrounds, color } = await drawMessage(
      "light",
      "<style>i{background:url(https://a.example/*/b.png)}p{background:#fffff0;color:#222}@media (prefers-color-scheme: dark){p{color:#eee}}</style><p>Merci</p>"
    );

    expect({ background: backgrounds.at(-1), color }).toStrictEqual({
      background: "rgb(255, 255, 240)",
      color: "rgb(34, 34, 34)",
    });
  });

  it("shows the images attached, a very large one once opened, and the icon of a broken one", async () => {
    const read = new Set<string>();
    const photo = await pngFile("photo.png", 30, 20);

    stubConversation(
      () => [
        {
          ...message,
          attachments: [
            image("photo.png", "2", 1000),
            image("broken.png", "3", 1000),
            image("scan.png", "4", 9_000_000),
            { ...image("logo.svg", "5", 10), type: "image/svg+xml" },
          ],
        },
      ],
      (part) => {
        read.add(part);

        return part === "3" ? { status: 502 } : { file: photo };
      }
    );
    await renderMail(`${MAILBOX}/inbox/900`);

    await expect.poll(() => drawn("photo.png")).toBe(30);
    await expect.poll(() => drawn("broken.png")).toBeUndefined();
    await expect.element(view("logo.svg")).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("link", { name: "Download photo.png" }))
      .toBeVisible();
    expect(read).toStrictEqual(new Set(["2", "3"]));

    await userEvent.click(view("scan.png"));

    await expect
      .element(page.getByRole("dialog").getByRole("img", { name: "scan.png" }))
      .toHaveProperty("naturalWidth", 30);

    await userEvent.keyboard("e{Escape}");

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(view("scan.png")).toHaveFocus();
  });

  it("shows the sender's address only while the message is open", async () => {
    await openMessage({
      from: { address: "grace@forged.example", name: "Grace Hopper" },
    });

    const address = page.getByText("grace@forged.example");

    await expect.element(address).toBeVisible();

    await userEvent.click(
      page.getByRole("button", { name: "Hide the message from Grace Hopper" })
    );

    await expect.element(address).not.toBeInTheDocument();
  });

  it("copies an address from the details, which unfold without folding the message", async () => {
    await openMessage({
      replyTo: [{ address: "desk@example.org", name: "Desk" }],
    });

    const details = page.getByRole("button", { name: /To me/u });

    await expect.element(details).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(details);
    await expect.element(details).toHaveAttribute("aria-expanded", "true");
    await expect
      .element(page.getByTitle("Content of the message"))
      .toBeVisible();

    await expect
      .element(page.getByRole("button", { name: `Copy ${me.address}` }))
      .toBeVisible();
    await userEvent.click(
      page.getByRole("button", { name: "Copy desk@example.org" })
    );

    await expect
      .element(page.getByText("Address copied").first())
      .toBeVisible();
    await expect(navigator.clipboard.readText()).resolves.toBe(
      "desk@example.org"
    );
  });

  it("shows the address of a person without a name once", async () => {
    const address = "noreply@example.com";
    await openMessage({ from: { address, name: "" } });

    const card = page.getByRole("article");
    await expect.element(card.getByText(address)).toHaveLength(1);

    await userEvent.click(page.getByRole("button", { name: /To me/u }));
    await expect.element(card.getByText(address)).toHaveLength(2);
  });

  it("names the people without an address, with nothing to copy", async () => {
    await openMessage({
      to: [
        { address: "", name: "undisclosed-recipients" },
        { address: "", name: "Friends" },
      ],
    });

    await userEvent.click(
      page.getByRole("button", { name: /To undisclosed-recipients/u })
    );

    const people = page.getByRole("definition").getByRole("listitem");

    await expect
      .poll(() => people.elements().map(({ textContent }) => textContent))
      .toEqual([
        "Grace Hopper <grace@example.com>",
        "undisclosed-recipients",
        "Friends",
      ]);
    expect(
      page.getByRole("button", { name: /^Copy/u }).elements()
    ).toHaveLength(1);
  });

  it.each([
    {
      after: [sized(grace, 200, { uid: 901 }), sized(linus, 600, { uid: 902 })],
      before: [sized(grace, 200, { uid: 901 })],
      heights: [600, 200],
      read: "Grace Hopper",
      shown: ["Hide Linus", "Hide Grace Hopper", "Show Linus"],
      title: "the newest message as another arrives",
    },
    {
      after: [
        sized(grace, 600, { uid: 901 }),
        sized(me, 60, { draft: true, uid: 902 }),
        sized(linus, 600, { uid: 903 }),
      ],
      before: [
        sized(grace, 600, { uid: 901 }),
        sized(me, 60, { draft: true, uid: 902 }),
      ],
      heights: [60, 600, 600],
      read: "Grace Hopper",
      shown: ["Hide me", "Hide Linus", "Hide Grace Hopper", "Show Linus"],
      title: "a message under a short draft as another arrives",
    },
    {
      after: [
        sized(grace, 200, { uid: 901 }),
        sized(me, 450, { draft: true, uid: 902 }),
        sized(linus, 600, { uid: 903 }),
      ],
      before: [
        sized(grace, 200, { uid: 901 }),
        sized(me, 450, { draft: true, uid: 902 }),
      ],
      heights: [450, 600, 200],
      read: "me",
      shown: ["Hide me", "Hide Linus", "Hide Grace Hopper", "Show Linus"],
      title: "a draft that fills the view as a message arrives",
    },
    {
      after: [sized(grace, 900, { uid: 901 }), sized(me, 100, { uid: 903 })],
      before: [
        sized(grace, 900, { uid: 901 }),
        sized(me, 300, { draft: true, uid: 902 }),
      ],
      heights: [100, 900],
      isAtEnd: true,
      read: "Grace Hopper",
      shown: ["Hide me", "Hide Grace Hopper", "Show Linus"],
      title: "the end of a message as a longer draft is sent",
    },
    {
      after: [sized(grace, 900, { uid: 901 })],
      before: [
        sized(grace, 900, { uid: 901 }),
        sized(me, 300, { draft: true, uid: 902 }),
      ],
      heights: [900],
      isAtEnd: true,
      read: "Grace Hopper",
      shown: ["Hide Grace Hopper", "Show Linus"],
      title: "the end of a message as a draft is deleted",
    },
  ])(
    "keeps where it is read $title",
    async ({ after, before, heights, isAtEnd = false, read, shown }) => {
      const { deliver } = await openConversation(before);

      const card = page.getByRole("button", {
        name: `Hide the message from ${read}`,
      });

      const topOf = () =>
        Math.round(card.element().getBoundingClientRect().top);

      await expect.element(card).toBeInTheDocument();
      await expect.poll(fittedHeights).not.toContain(undefined);

      if (isAtEnd) {
        await scrollToEnd();
      }

      const top = topOf();

      deliver(after);
      window.dispatchEvent(new Event("visibilitychange"));

      await expect.poll(fittedHeights).toStrictEqual(heights);
      expect(names()).toStrictEqual(shown);
      await expect.poll(topOf).toBe(top);
    }
  );

  it("starts at the top when opened again, with the message that came in meanwhile", async () => {
    const read = sized(grace, 600, { uid: 901 });
    const { deliver, router } = await openConversation([read]);

    await expect.poll(fittedHeights).toStrictEqual([600]);
    await router.navigate({ to: `${MAILBOX}/inbox` });
    await expect
      .element(page.getByRole("heading", { level: 1, name: "Invoice" }))
      .not.toBeInTheDocument();

    deliver([read, sized(linus, 600, { uid: 902 })]);
    await router.navigate({ to: `${MAILBOX}/inbox/900` });

    await expect.poll(fittedHeights).toStrictEqual([600, 600]);
    expect(document.querySelector("[data-slot=conversation]")?.scrollTop).toBe(
      0
    );
  });

  it("shows what the list told of a conversation while its messages load", async () => {
    const gmail = heldBack();

    stubApi(async ({ path }) => {
      if (path.startsWith(`${CONVERSATIONS}/`)) {
        await gmail.until;
      }

      return { body: answers.get(path), status: 200 };
    });
    await renderMail();

    await userEvent.click(
      page.getByRole("link", { name: /Grace Hopper.*Invoice/u })
    );

    await expect
      .element(page.getByRole("main").getByText("Invoice"))
      .toBeVisible();
  });

  it("opens on a phone a conversation of the list read before it is tapped, Gmail out of reach since", async () => {
    await page.viewport(...PHONE);
    const reads: SentRequest[] = [];

    stubApi(({ path }) => ({ body: answers.get(path), status: 200 }), {
      reads,
    });
    await renderMail();
    await expect
      .poll(() => reads.some(({ path }) => path === `${CONVERSATIONS}/900`))
      .toBe(true);
    stubApi(() => unreachable);

    await userEvent.click(
      page.getByRole("link", { name: /Grace Hopper.*Invoice/u })
    );

    await expect
      .element(page.getByRole("heading", { name: "Invoice" }))
      .toBeVisible();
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
