import { describe, expect, it } from "vite-plus/test";

import { approvalText } from "#/agents/approval-text.ts";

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
});
