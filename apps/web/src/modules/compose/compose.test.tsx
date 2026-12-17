import { Schema } from "effect";
import {
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import {
  MAILBOX,
  CONVERSATIONS,
  grace,
  me,
  message,
  renderMail,
  stubMail,
} from "#/lib/test-mail.tsx";
import { fillStorage, pngFile } from "#/lib/test-utils.tsx";
import { blankDraft } from "#/modules/compose/draft.ts";
import { keepDraft, keptDraft } from "#/modules/compose/kept-draft.ts";
import {
  keepSignature,
  replaceSignature,
} from "#/modules/compose/signature.ts";

const button = (name: string) =>
  page.getByRole("button", { exact: true, name });

const linus = { address: "linus@example.com", name: "Linus Pauling" };

const to = page.getByRole("combobox", { exact: true, name: "To" });
const body = page.getByRole("textbox", { exact: true, name: "Message" });
const composer = page.getByRole("dialog");

const sendNow = page
  .getByRole("listitem")
  .filter({ hasText: "Sending" })
  .getByRole("button", { name: "Close" });

const write = async () => {
  await expect.element(button("New message")).toBeVisible();
  await userEvent.keyboard("c");
};

const reply = async () => {
  await expect.element(button("Reply")).toBeVisible();
  await userEvent.keyboard("r");
  await expect.element(body).toHaveFocus();
};

const requests = (sent: readonly { readonly path: string }[]) =>
  sent.map(({ path }) => path.replace("/api/mail/", ""));

describe("writing a message", () => {
  it("completes a recipient, and sends what was written unless undone", async () => {
    const sent = await stubMail();
    await renderMail();

    await write();
    await expect.element(to).toHaveFocus();
    await userEvent.keyboard("gra");
    await expect.element(page.getByRole("option")).toBeVisible();
    await userEvent.keyboard("{Enter}linus@example.com,");
    await expect.element(composer.getByText("Grace Hopper")).toBeVisible();
    await userEvent.fill(page.getByRole("textbox", { name: "Subject" }), "Hi");
    await userEvent.click(body);
    await userEvent.keyboard("See you{ControlOrMeta>}{Enter}{/ControlOrMeta}");
    await expect.element(composer).not.toBeInTheDocument();

    await userEvent.click(button("Undo"));
    await expect.element(body).toHaveTextContent("See you");
    expect(requests(sent)).toStrictEqual([]);
    await expect.element(sendNow).not.toBeInTheDocument();

    await userEvent.click(button("Send"));
    await userEvent.click(sendNow);

    await expect.element(page.getByText("Message sent")).toBeVisible();
    expect(keptDraft(me.address)).toBeNull();
    expect(sent).toMatchObject([
      {
        body: {
          subject: "Hi",
          text: "See you",
          to: [grace, { address: "linus@example.com", name: "" }],
        },
        path: "/api/mail/messages",
      },
    ]);
  });

  it("gives a message back on Ctrl or Cmd and Z before it is sent", async () => {
    const sent = await stubMail();
    await renderMail();
    await write();
    await expect.element(to).toHaveFocus();
    await userEvent.keyboard("linus@example.com,");
    await userEvent.fill(page.getByRole("textbox", { name: "Subject" }), "Hi");
    await userEvent.click(body);
    await userEvent.keyboard("See you{ControlOrMeta>}{Enter}{/ControlOrMeta}");
    await expect.element(composer).not.toBeInTheDocument();

    await userEvent.keyboard("{ControlOrMeta>}z{/ControlOrMeta}");

    await expect.element(body).toHaveTextContent("See you");
    await expect.element(button("Undo")).not.toBeInTheDocument();
    expect(requests(sent)).toStrictEqual([]);
  });

  it("tells what is not an address instead of sending", async () => {
    const sent = await stubMail();
    await renderMail();
    await userEvent.click(button("New message"));

    await userEvent.click(button("Send"));
    await expect
      .element(page.getByText("Add a recipient first."))
      .toBeVisible();

    await userEvent.fill(to, "grace at home");
    await userEvent.click(button("Send"));
    await expect
      .element(page.getByText("grace at home is not an email address."))
      .toBeVisible();
    expect(requests(sent)).toStrictEqual([]);
  });

  it("gives back a message Gmail refuses", async () => {
    await stubMail(() => ({ status: 502 }));
    await renderMail(`${MAILBOX}/inbox/1`);
    await reply();
    await userEvent.keyboard("Thanks");
    await userEvent.click(button("Send"));
    await userEvent.click(sendNow);

    await expect
      .element(page.getByText("Could not send your message. It is open again."))
      .toBeVisible();
    await expect.element(body).toHaveTextContent("Thanks");
  });

  it("answers an older message from its own menu, left folded", async () => {
    const older = {
      ...message,
      html: "<p>First words</p>",
      messageId: "<older@example.com>",
      to: [me, linus],
      uid: 899,
      unread: false,
    };

    const sent = await stubMail(
      undefined,
      new Map([
        [
          `${CONVERSATIONS}/1`,
          {
            folders: ["inbox"],
            id: "1",
            messages: [older, { ...message, from: linus }],
            subject: "Invoice",
          },
        ],
      ])
    );

    await renderMail(`${MAILBOX}/inbox/1`);
    await userEvent.click(button("Actions for the message from Grace Hopper"));
    await userEvent.click(page.getByRole("menuitem", { name: "Reply to all" }));
    await expect.element(body).toHaveFocus();
    await userEvent.click(button("Send"));
    await userEvent.click(sendNow);

    await expect
      .poll(() => sent.at(-1))
      .toMatchObject({
        body: {
          cc: [linus],
          inReplyTo: "<older@example.com>",
          to: [grace],
        },
      });
    expect(JSON.stringify(sent.at(-1))).toContain("First words");
    await expect
      .element(button("Show the message from Grace Hopper"))
      .toBeVisible();
  });

  it("never sorts the mail behind with a key pressed in it", async () => {
    await stubMail();
    await renderMail(`${MAILBOX}/inbox/1`);
    await reply();
    button("Attach files").element().focus();
    await userEvent.keyboard("e");
    await userEvent.keyboard("{Escape}");

    await expect.element(composer).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("link", { name: /Invoice/u }))
      .toBeVisible();
  });
});

const shownWidths = () =>
  [...document.querySelectorAll<HTMLImageElement>("li button img")].map(
    ({ naturalWidth }) => naturalWidth
  );

const attachTwo = async () => {
  await userEvent.upload(
    document.querySelector("input[type=file]") ?? document.body,
    [await pngFile("image.png", 30, 20), await pngFile("image.png", 60, 20)]
  );
  await expect.poll(shownWidths).toStrictEqual([30, 60]);
};

describe("the images of a message being written", () => {
  const thumbnails = page.getByRole("button", { name: "View image.png" });
  const large = page.getByRole("dialog", { name: "image.png" });

  beforeEach(async () => {
    await stubMail();
    await renderMail();
    await write();
  });

  it("show at once, and large until Escape, which leaves the message open", async () => {
    await attachTwo();

    thumbnails.nth(1).element().focus();
    await userEvent.keyboard("{Enter}");
    await expect
      .element(large.getByRole("img", { name: "image.png" }))
      .toHaveProperty("naturalWidth", 60);
    await userEvent.keyboard("{ArrowRight}");
    await expect
      .element(large.getByRole("img", { name: "image.png" }))
      .toHaveProperty("naturalWidth", 30);

    await userEvent.keyboard("{Escape}");

    await expect.element(large).not.toBeInTheDocument();
    await expect.element(thumbnails.nth(1)).toHaveFocus();
    await expect.element(to).toBeVisible();
  });

  it("go when removed, and free their memory", async () => {
    const made = vi.spyOn(URL, "createObjectURL");
    const freed = vi.spyOn(URL, "revokeObjectURL");

    onTestFinished(() => {
      vi.restoreAllMocks();
    });

    await attachTwo();
    await userEvent.click(button("Remove image.png").first());

    await expect.poll(shownWidths).toStrictEqual([60]);
    expect(freed).toHaveBeenCalledWith(made.mock.results[0]?.value);

    await userEvent.click(button("Remove image.png"));

    await expect.element(thumbnails).not.toBeInTheDocument();
    expect(freed).toHaveBeenCalledTimes(made.mock.calls.length);
  });
});

describe("a message left", () => {
  let sent: Awaited<ReturnType<typeof stubMail>> = [];

  beforeEach(async () => {
    sent = await stubMail();
  });

  it("goes to Gmail's drafts, unless nothing was written", async () => {
    await renderMail(`${MAILBOX}/inbox/1`);
    await reply();
    await userEvent.keyboard("{Escape}");
    await expect.element(composer).not.toBeInTheDocument();
    expect(requests(sent)).not.toContain("drafts");

    await reply();
    await userEvent.keyboard("Later");
    await userEvent.click(button("Close and keep as a draft"));

    await expect.element(page.getByText("Draft saved")).toBeVisible();
    await expect.poll(() => requests(sent)).toContain("drafts");
  });

  it("is open again when the app comes back", async () => {
    await renderMail();
    await expect.element(button("New message")).toBeVisible();
    await write();
    await expect.element(to).toHaveFocus();
    await userEvent.click(body);
    await userEvent.keyboard("Not yet");
    await cleanup();

    await renderMail();

    await expect.element(body).toHaveTextContent("Not yet");
  });

  it("is open again when it was kept before its files had a type", async () => {
    localStorage.setItem(
      `compose-draft:${me.address}`,
      JSON.stringify({
        bcc: [],
        cc: [],
        forwarded: [
          { folder: "inbox", name: "photo.png", part: "2", size: 10, uid: 9 },
        ],
        html: "<p>Not yet</p>",
        id: "kept",
        inReplyTo: null,
        quote: "",
        references: [],
        replaces: null,
        subject: "",
        to: [],
      })
    );
    await renderMail();

    await expect.element(body).toHaveTextContent("Not yet");
    await expect.element(composer.getByText("photo.png")).toBeVisible();
  });
});

const LOGO = "data:image/png;base64,AAEC";

const decodeSent = Schema.decodeUnknownSync(
  Schema.Struct({ html: Schema.String, text: Schema.String })
);

describe("a signature with an image", () => {
  it("starts a new message, a reply and a forward, and is nothing written", async () => {
    const sent = await stubMail();
    keepSignature(
      me.address,
      `<p><img alt="Logo" src="${LOGO}" width="120"></p>`
    );
    await renderMail(`${MAILBOX}/inbox/1`);
    await expect.element(button("Reply")).toBeVisible();
    const logo = body.getByRole("img", { name: "Logo" });

    const isSigned = async (key: string) => {
      await userEvent.keyboard(key);
      await expect.element(logo).toHaveAttribute("src", LOGO);
      await expect.element(logo).toHaveAttribute("width", "120");
      await userEvent.keyboard("{Escape}");
      await expect.element(composer).not.toBeInTheDocument();
    };

    await isSigned("c");
    await isSigned("r");
    await isSigned("f");

    expect(requests(sent)).not.toContain("drafts");
    expect(keptDraft(me.address)).toBeNull();
  });

  it("is sent with the layout of its HTML, and nothing of it runs", async () => {
    const sent = await stubMail();
    onTestFinished(() => {
      localStorage.clear();
    });
    keepSignature(
      me.address,
      `<div class="courriel_signature"><table>
        <tbody><tr><td style="padding: 4px;"><p>Ada</p></td><td><img width="80" style="height: 40px;" src="${LOGO}" alt="Logo" onerror="x()"></td></tr></tbody>
      </table></div>`
    );
    await renderMail(`${MAILBOX}/inbox/1`);
    await expect.element(button("Reply")).toBeVisible();
    await userEvent.keyboard("r");
    await expect.element(body.getByRole("cell", { name: "Ada" })).toBeVisible();
    await userEvent.click(body.getByRole("paragraph").first());
    await userEvent.keyboard("Hello");
    await userEvent.click(button("Send"));
    await userEvent.click(sendNow);

    await expect.element(page.getByText("Message sent")).toBeVisible();
    const { html, text } = decodeSent(sent.at(-1)?.body);
    expect(html).toContain(
      '<td style="padding: 4px;"><p>Ada</p></td><td><img src="'
    );
    expect(html).toContain('style="height: 40px;"');
    expect(html).not.toContain("onerror");
    expect(text).toMatch(/^Hello\n+Ada\n+Logo/u);
  });

  it("comes back with a draft this device has no room to keep whole", () => {
    onTestFinished(() => {
      localStorage.clear();
    });
    const image = `${LOGO}${"A".repeat(400_000)}`;
    const signature = `<p>Ada <img alt="Logo" src="${image}"></p>`;
    keepSignature(me.address, signature);
    fillStorage(10_000);

    const html = `<p>Hello</p>${signature}`;
    const isKept = keepDraft({ ...blankDraft(me.address), html });

    expect(isKept).toBeTruthy();
    expect(keptDraft(me.address)?.html).toBe(html);

    replaceSignature(
      me.address,
      `<p><img alt="Other" src="${LOGO}"><img alt="Logo" src="${image}"></p>`
    );
    expect(keptDraft(me.address)?.html).toBe(html);

    replaceSignature(me.address, `<p><img alt="Other" src="${LOGO}"></p>`);
    expect(keptDraft(me.address)?.html).toBe("<p>Hello</p><p>Ada Logo</p>");
  });
});

describe("a draft of Gmail", () => {
  it("is written on, then sent in its place", async () => {
    const draft = {
      ...message,
      draft: true,
      html: "<div>Half</div>",
      messageId: "<half@example.com>",
      to: [grace],
    };

    const sent = await stubMail(
      undefined,
      new Map([
        [
          `${CONVERSATIONS}/1`,
          { folders: ["drafts"], id: "1", messages: [draft], subject: "Half" },
        ],
      ])
    );

    await renderMail(`${MAILBOX}/drafts/1`);
    await userEvent.click(button("Continue writing"));
    await expect.element(body).toHaveTextContent("Half");
    await expect.element(composer.getByText("invoice.pdf")).toBeVisible();
    await userEvent.click(button("Send"));
    await userEvent.click(sendNow);

    await expect.element(page.getByText("Message sent")).toBeVisible();
    expect(sent.at(-1)).toMatchObject({
      body: {
        forwarded: [{ folder: "drafts", part: "2", uid: 900 }],
        replaces: "<half@example.com>",
      },
    });
  });
});
