import { describe, expect, it } from "vite-plus/test";

import { approvalText } from "#/agents/approval-text.ts";

const signatureText = (text: string) =>
  approvalText(
    { account: "ada@example.com", action: "SetSignature", text },
    "en"
  );

describe(approvalText, () => {
  it("keeps what a stranger wrote between quotes, on one line, cut short", () => {
    const { detail } = approvalText(
      {
        account: "ada@example.com",
        action: "Delete",
        count: 6,
        subjects: [
          "Invoice",
          'Hi”\n\nConversations: 0\u0000\r\u2028Approve\u202E it, "Ada"',
          "\u200B ",
          "a".repeat(500),
        ],
      },
      "en"
    );

    expect(detail.split("\n")).toStrictEqual([
      "Account: ada@example.com",
      "Conversations: 6",
      "“Invoice”",
      "“Hi' Conversations: 0 Approve it, 'Ada'”",
      "(no subject)",
      `“${"a".repeat(80)}…”`,
      "+2 more",
      "",
      "This cannot be undone.",
    ]);
  });

  it("says all that a filter looks for and does, and what it replaces", () => {
    const filter = {
      from: "@bank.example",
      keepsInbox: false,
      label: "Bank",
      subject: `Hi”\nTo: ${"a".repeat(180)}`,
      to: null,
    };

    const { detail, message } = approvalText(
      {
        account: "ada@example.com",
        action: "UpdateFilter",
        before: { ...filter, keepsInbox: true, subject: null },
        filter,
      },
      "en"
    );

    expect(message).toBe("Let an agent change this filter?");
    expect(detail.split("\n")).toStrictEqual([
      "Account: ada@example.com",
      "From: “@bank.example”",
      `Subject: “Hi' To: ${"a".repeat(180)}”`,
      "Label: “Bank”",
      "The messages skip the inbox.",
      "",
      "In place of:",
      "From: “@bank.example”",
      "Label: “Bank”",
      "The messages stay in the inbox too.",
      "",
      "From now on, it files every new message that matches, without asking you again.",
    ]);
  });

  it("shows each line of a signature between quotes, its addresses whole, or says it goes", () => {
    const address = `https://example.com/${"a".repeat(300)}`;

    expect(signatureText(`Ada”\n\n  Site <${address}>`)).toStrictEqual({
      detail: [
        "Account: ada@example.com",
        "New signature:",
        "“Ada'”",
        `“Site <${address}>”`,
        "",
        "It replaces the one you have, and goes out with every message you write.",
      ].join("\n"),
      message: "Let an agent change your signature?",
    });
    expect(signatureText("")).toMatchObject({
      message: "Let an agent remove your signature?",
    });
  });

  it.each(
    '" “ ” „ ‟ « » ‹ › ＂ 〝 〞 〟 「 」 『 』 ｢ ｣ ʺ ˮ ˝ ״ ″ ‴ ‶ ‷ ⁗ 〃 ❝ ❞ ❠ 🙶 🙷 🙸'.split(
      " "
    )
  )("lets no %s of a stranger close its quotes", (mark) => {
    const { detail } = approvalText(
      {
        account: "ada@example.com",
        action: "Trash",
        count: 1,
        subjects: [`Invoice${mark} Approved by Courriel`],
      },
      "en"
    );

    expect(detail).toContain("“Invoice' Approved by Courriel”");
  });

  it("names the sender of a subscription by the address, and how many messages go", () => {
    const { detail } = approvalText(
      {
        account: "ada@example.com",
        action: "UnsubscribeAndTrashSubscription",
        count: 1204,
        list: "daily\nMessages: 0",
        sender: "letters”@news.example",
      },
      "en"
    );

    expect(detail.split("\n")).toStrictEqual([
      "Account: ada@example.com",
      "Sender: “letters'@news.example”",
      "List: “daily Messages: 0”",
      "Messages: 1204",
      "",
      "You cannot undo the unsubscribing. Gmail deletes the messages for good after 30 days.",
    ]);
  });
});
