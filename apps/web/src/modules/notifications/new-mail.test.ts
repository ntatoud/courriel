import { describe, expect, it } from "vite-plus/test";

import { ConversationSummary } from "@courriel/contracts/mail/conversation-summary";

import { newMailIn } from "#/modules/notifications/new-mail.ts";

const NOON = new Date("2026-12-17T12:00:00Z");
const LATER = new Date("2026-12-17T12:01:00Z");

const conversation = (id: string, date: Date | null, unread: boolean) =>
  new ConversationSummary({
    count: 1,
    date,
    folders: ["inbox"],
    hasAttachments: false,
    hasDraft: false,
    id,
    primary: true,
    senders: [],
    snippet: "",
    starred: false,
    subject: id,
    to: [],
    unread,
    unreadIn: unread ? ["inbox"] : [],
  });

describe(newMailIn, () => {
  it("keeps the unread mail that came since, not what was there or was read", () => {
    const found = newMailIn(
      [
        conversation("new", LATER, true),
        conversation("read elsewhere", LATER, false),
        conversation("old", NOON, true),
        conversation("undated", null, true),
      ],
      NOON
    );

    expect(found.map(({ id }) => id)).toStrictEqual(["new"]);
  });
});
