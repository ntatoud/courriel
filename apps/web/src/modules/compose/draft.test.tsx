import { describe, expect, it } from "vite-plus/test";

import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationMessage } from "@courriel/contracts/mail/conversation-message";

import {
  forwardDraft,
  reopenedDraft,
  replyDraft,
} from "#/modules/compose/draft.ts";
import { outgoingOf } from "#/modules/compose/outgoing.ts";

const me = { address: "ada@example.com", name: "Ada Lovelace" };
const grace = { address: "grace@example.com", name: "Grace Hopper" };
const linus = { address: "linus@example.com", name: "" };

const received = {
  attachments: [
    { name: "plan.pdf", part: "2", size: 10, type: "application/pdf" },
  ],
  authenticated: false,
  bcc: [],
  cc: [linus, { address: "GRACE@example.com", name: "" }],
  date: new Date("2026-11-30T15:04:00Z"),
  draft: false,
  from: grace,
  html: "<style>p{color:red}</style><p>Plan</p><script>alert(1)</script>",
  messageId: "<plan@example.com>",
  received: true,
  references: ["<first@example.com>"],
  replyTo: [],
  starred: false,
  subject: "Plan",
  text: null,
  to: [{ address: "ADA@example.com", name: "" }],
  uid: 7,
  unread: false,
  unsubscribe: null,
};

const message = ConversationMessage.make(received);

describe("a reply", () => {
  it("goes to the sender, or to everyone but the User, in the conversation", () => {
    expect(replyDraft(message, me.address, { isToAll: false })).toMatchObject({
      cc: [],
      inReplyTo: "<plan@example.com>",
      references: ["<first@example.com>", "<plan@example.com>"],
      subject: "Re: Plan",
      to: [grace],
    });
    expect(replyDraft(message, me.address, { isToAll: true })).toMatchObject({
      cc: [linus],
      to: [grace],
    });
  });

  it("goes where the sender asks for answers, and after one's own message to whom it was for", () => {
    const list = { address: "list@example.com", name: "" };

    expect(
      replyDraft(
        ConversationMessage.make({ ...received, replyTo: [list] }),
        me.address,
        { isToAll: false }
      ).to
    ).toStrictEqual([list]);
    expect(
      replyDraft(
        ConversationMessage.make({ ...received, from: me, to: [linus] }),
        me.address,
        { isToAll: false }
      ).to
    ).toStrictEqual([linus]);
  });

  it("adds no second Re:, and quotes without the scripts", () => {
    const { quote, subject } = replyDraft(
      ConversationMessage.make({ ...received, subject: "RE: Plan" }),
      me.address,
      { isToAll: false }
    );

    expect(subject).toBe("RE: Plan");
    expect(quote).toContain("<p>Plan</p>");
    expect(quote).toContain("Grace Hopper &lt;grace@example.com&gt;");
    expect(quote).not.toContain("script");
  });

  it("quotes a message without HTML as text, not as markup", () => {
    const { quote } = replyDraft(
      ConversationMessage.make({
        ...received,
        html: null,
        text: "1 < 2\n<b>3</b>",
      }),
      me.address,
      { isToAll: false }
    );

    expect(quote).toContain("1 &lt; 2\n&lt;b&gt;3&lt;/b&gt;");
  });
});

describe("a forward", () => {
  it("carries the files and who wrote it", () => {
    const draft = forwardDraft(message, {
      account: me.address,
      folder: "inbox",
    });

    expect(draft).toMatchObject({
      forwarded: [{ folder: "inbox", name: "plan.pdf", part: "2", uid: 7 }],
      subject: "Fwd: Plan",
      to: [],
    });
    expect(draft.quote).toContain("Subject: Plan");
  });
});

describe("a draft", () => {
  it("opens again as it was left, its quote apart", async () => {
    const written = {
      ...replyDraft(message, me.address, { isToAll: false }),
      html: "<p>Hello</p><p></p><p>Ada</p>",
    };

    const sent = await outgoingOf(written);

    expect(sent.text).toMatch(/^Hello\n\nAda\n\nOn /u);

    const kept = ConversationMessage.make({
      ...received,
      draft: true,
      html: sent.html,
      messageId: "<draft@example.com>",
      references: sent.references,
    });

    const again = reopenedDraft(kept, {
      account: me.address,
      conversation: Conversation.make({
        folders: [],
        id: "1",
        messages: [kept],
        subject: "Plan",
      }),
      folder: "drafts",
    });

    expect(again).toMatchObject({
      inReplyTo: written.inReplyTo,
      quote: written.quote,
      replaces: "<draft@example.com>",
    });
    expect(again.html.replaceAll(/<[^p]*?>| style="[^"]*"/gu, "")).toBe(
      "<p>Hello</p><p></p><p>Ada</p>"
    );
  });

  it("is sent with its formats and images as mail clients show them, and reads well without", async () => {
    const image =
      '<img alt="Logo <1>" src="data:image/png;base64,AAEC" width="120">';

    const { html, text } = await outgoingOf({
      ...replyDraft(message, me.address, { isToAll: false }),
      html: `<h2>Ada</h2><p><a href="https://example.com">Engines</a></p><ul><li><p>London</p></li></ul><hr><p>${image}</p>`,
      quote: "",
    });

    const sent = new DOMParser().parseFromString(html, "text/html");

    const styleOf = (name: string) =>
      sent.querySelector<HTMLElement>(name)?.style;

    expect(styleOf("h2")).toMatchObject({ fontSize: "1.25em", margin: "0px" });
    expect(styleOf("img")).toMatchObject({ maxWidth: "100%", width: "120px" });
    expect(html).toContain('<img src="data:image/png;base64,AAEC"');
    expect(sent.querySelector("img")).toMatchObject({
      alt: "Logo <1>",
      width: 120,
    });
    expect(text).toBe(
      "Ada\nEngines <https://example.com>\n- London\n---\nLogo <1>"
    );
  });
});
