import { describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { cleanup } from "vitest-browser-react";

import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";

import {
  answers,
  CONVERSATIONS,
  grace,
  MAILBOX,
  renderMail,
  summary,
} from "#/lib/test-mail.tsx";
import { heldBack, renderRoutes, stubApi } from "#/lib/test-utils.tsx";
import { GroupRow } from "#/modules/mail/group-row.tsx";
import { SettingsPage } from "#/modules/settings/settings-page.tsx";

const DESKTOP = [1280, 800] as const;

const CHANGES = `${CONVERSATIONS}/changes`;
const IDS = "/api/mail/conversation-ids";

const PROMOTIONS = "category:promotions";

const at = (id: string, subject: string, hour: number) => ({
  ...summary(id, subject),
  date: new Date(Date.UTC(2026, 10, 30, hour)).toISOString(),
});

const offer = {
  ...at("7", "Three novels", 12),
  folders: ["inbox", PROMOTIONS],
};

const groupAt = (hour: number) => ({
  category: "promotions",
  date: new Date(Date.UTC(2026, 10, 30, hour)).toISOString(),
  senders: [{ address: "offers@books.example", name: "Harbour Books" }, grace],
  unread: 2,
});

const newer = at("1", "Invoice", 15);
const older = at("2", "Lunch", 9);

type Pages = (before: string | undefined) => object;

interface Held {
  readonly id: string;
  readonly messages: readonly string[];
  readonly unread: readonly string[];
}

const holding = (id: string, isUnread = true) =>
  ({
    id,
    messages: [`${id}-new`, `${id}-old`],
    unread: isUnread ? [`${id}-old`] : [],
  }) satisfies Held;

const wholeInbox: Pages = () => ({
  conversations: [newer, older],
  groups: [groupAt(12)],
  next: null,
});

const stubGroups = async ({
  after,
  named,
  held = () => [holding("7")],
  inbox = wholeInbox,
}: {
  readonly after?: Promise<void>;
  readonly named?: Promise<void>;
  readonly held?: (folder: string | undefined) => readonly Held[];
  readonly inbox?: Pages;
} = {}) => {
  await page.viewport(...DESKTOP);
  const reads: Parameters<Parameters<typeof stubApi>[0]>[0][] = [];

  const sent = stubApi(
    ({ path, query }) => {
      if (path === CHANGES) {
        return { after, status: 204 };
      }

      if (path === IDS) {
        return { after: named, body: held(query?.folder), status: 200 };
      }

      if (path !== CONVERSATIONS) {
        return { body: answers.get(path), status: 200 };
      }

      return {
        body:
          query?.folder === PROMOTIONS
            ? { conversations: [offer], next: null }
            : inbox(query?.before),
        status: 200,
      };
    },
    { reads }
  );

  return { reads, sent };
};

const group = page.getByRole("link", { name: /Promotions/u });

const rows = () =>
  page
    .getByRole("region", { name: "Conversations" })
    .getByRole("link")
    .elements()
    .map(
      ({ textContent }) =>
        /Invoice|Lunch|Promotions|Photos/u.exec(textContent)?.[0]
    );

const archive = page.getByRole("button", { name: "Archive all of Promotions" });

const bodies = (sent: Awaited<ReturnType<typeof stubGroups>>["sent"]) =>
  sent.map(({ body }) => body);

describe(GroupRow, () => {
  it("stands at the place of its newest message, and opens what it holds from the keyboard", async () => {
    await stubGroups();
    await renderMail();

    await expect
      .element(group)
      .toHaveTextContent("Promotions2 unreadNov 30Harbour, Grace");
    expect(rows()).toStrictEqual(["Invoice", "Promotions", "Lunch"]);

    group.element().focus();
    await userEvent.keyboard("{Enter}");

    await expect
      .element(page.getByRole("link", { name: /Three novels/u }))
      .toBeVisible();

    await userEvent.click(page.getByRole("link", { name: "Go to Inbox" }));

    await expect.element(group).toBeVisible();
  });

  it("waits for the page of its newest message", async () => {
    await stubGroups({
      inbox: (before) =>
        before === undefined
          ? { conversations: [newer], groups: [groupAt(8)], next: 5 }
          : { conversations: [older], next: null },
    });
    await renderMail();

    await expect.element(group).toBeVisible();
    expect(rows()).toStrictEqual(["Invoice", "Lunch", "Promotions"]);
  });

  it("archives exactly what it said it would, by 500 at most, and takes it back", async () => {
    const ids = Array.from({ length: 501 }, (_, index) => String(index + 10));

    const { sent } = await stubGroups({
      held: () => ids.map((id) => holding(id)),
    });

    await renderMail();
    await userEvent.click(archive);

    await expect
      .element(page.getByText(/Conversations to archive: 501\./u))
      .toBeVisible();
    expect(sent).toStrictEqual([]);

    await userEvent.click(
      page.getByRole("button", { exact: true, name: "Archive" })
    );
    await userEvent.click(page.getByRole("button", { name: "Undo" }));

    const changes = (action: (typeof ConversationChange.Type)["action"]) =>
      [ids.slice(0, 500), ids.slice(500)].map((chunk) => ({
        action,
        folder: PROMOTIONS,
        ids: chunk,
        messages: chunk.flatMap((id) => holding(id).messages),
      }));

    await expect
      .poll(() => bodies(sent))
      .toStrictEqual([
        ...changes({ _tag: "File", add: [], remove: ["inbox"] }),
        ...changes({ _tag: "File", add: ["inbox"], remove: [] }),
      ]);
  });

  it("asks about one group at a time, each with its own count", async () => {
    const gmail = heldBack();

    const { sent } = await stubGroups({
      held: (folder) =>
        (folder === PROMOTIONS ? ["7", "8", "9"] : ["10"]).map((id) =>
          holding(id)
        ),
      inbox: () => ({
        conversations: [newer, older],
        groups: [groupAt(12), { ...groupAt(11), category: "social" }],
        next: null,
      }),
      named: gmail.until,
    });

    await renderMail();
    await userEvent.click(archive);
    await userEvent.click(
      page.getByRole("button", { name: "Archive all of Social" })
    );
    gmail.letGo();

    const yes = page
      .getByRole("alertdialog", { name: /Promotions/u })
      .getByRole("button", { name: "Archive" });

    await expect
      .element(page.getByText(/Conversations to archive: 3\./u))
      .toBeVisible();
    await userEvent.click(yes);
    await expect
      .element(page.getByText(/Conversations to archive: 1\./u))
      .toBeVisible();

    await expect
      .poll(() => bodies(sent))
      .toStrictEqual([
        {
          action: { _tag: "File", add: [], remove: ["inbox"] },
          folder: PROMOTIONS,
          ids: ["7", "8", "9"],
          messages: ["7-new", "7-old", "8-new", "8-old", "9-new", "9-old"],
        },
      ]);
  });

  it("marks as read what is unread in it, and takes it back", async () => {
    const { sent } = await stubGroups({
      held: () => [holding("7"), holding("8", false)],
    });

    await renderMail();
    await userEvent.click(
      page.getByRole("button", { name: "Mark all of Promotions as read" })
    );
    await userEvent.click(page.getByRole("button", { name: "Undo" }));

    await expect
      .poll(() => bodies(sent))
      .toStrictEqual(
        [true, false].map((read) => ({
          action: { _tag: "MarkRead", read },
          folder: PROMOTIONS,
          ids: ["7"],
          messages: ["7-old"],
        }))
      );
  });

  it("takes a conversation back into its group, not into the inbox", async () => {
    const gmail = heldBack();
    await stubGroups({ after: gmail.until });
    await renderMail();
    await userEvent.click(group);

    const row = page.getByRole("link", { name: /Three novels/u });
    await userEvent.hover(row);
    await userEvent.click(page.getByRole("button", { name: "Archive" }));
    await expect.element(row).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("button", { name: "Undo" }));
    await expect.element(row).toBeVisible();

    await userEvent.click(page.getByRole("link", { name: "Go to Inbox" }));
    await expect.element(group).toBeVisible();
    expect(rows()).toStrictEqual(["Invoice", "Promotions", "Lunch"]);
  });

  it("sets nothing apart once every category is off in the settings", async () => {
    const { reads } = await stubGroups();
    await renderRoutes({ "/": SettingsPage });

    await userEvent.click(
      page.getByRole("switch", { name: "Group promotions" })
    );
    await userEvent.click(
      page.getByRole("switch", { name: "Group social messages" })
    );
    await userEvent.click(page.getByRole("switch", { name: "Group forums" }));

    await cleanup();
    reads.length = 0;
    await renderMail(`${MAILBOX}/inbox`);
    await expect
      .element(page.getByRole("link", { name: /Invoice/u }))
      .toBeVisible();

    expect(
      reads.filter(({ query }) => query?.grouped !== undefined)
    ).toStrictEqual([]);
  });
});
