import { Schema } from "effect";
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";

import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import type { SubscriptionEnd } from "@courriel/contracts/mail/subscription-end";
import { SubscriptionList } from "@courriel/contracts/mail/subscription-list";

import { fakeGmail } from "#/test/fake-gmail.ts";
import { fakeInternet } from "#/test/fake-internet.ts";
import type { Quirks, Seed } from "#/test/gmail/store.ts";
import { testApp } from "#/test/harness.ts";

const decodeList = Schema.decodeUnknownSync(SubscriptionList);
const decodeMail = Schema.decodeUnknownSync(ConversationList);

const internet = await fakeInternet();

const MAIL = "http://localhost/api/mail";
const ADA = "ada@example.com";
const WORK = "ada@engines.example";
const PASSWORD = "abcdefghijklmnop";

const SLOW_MS = 15_000;

const ONE_CLICK = [
  "List-Unsubscribe: <https://news.example/leave>",
  "List-Unsubscribe-Post: List-Unsubscribe=One-Click",
];

const DAILY = "List-Id: The Daily <Daily.News.Example>";
const WEEKLY = "List-Id: <weekly.news.example>";

const NEWS = "The News <letters@news.example>";

const daily = { address: "letters@news.example", list: "daily.news.example" };

const letter = (
  subject: string,
  headers: readonly string[],
  { from = NEWS, ...seed }: Partial<Seed> & { readonly from?: string } = {}
) =>
  ({
    date: "2026-11-01T09:00:00Z",
    source: [...headers, `From: ${from}`, `Subject: ${subject}`, "", "Hi"].join(
      "\r\n"
    ),
    ...seed,
  }) satisfies Seed;

type Payload =
  | typeof SubscriptionEnd.Type
  | { readonly appPassword: string; readonly email: string };

const copies = (count: number, make: (index: number) => Seed) =>
  Array.from({ length: count }, (_, index) => make(index));

const mail = [
  letter("Daily, years ago", [...ONE_CLICK, DAILY], {
    date: "2019-01-01T09:00:00Z",
    from: "Old Name <LETTERS@news.example>",
    thread: "900",
  }),
  letter("Re: Daily, years ago", [], {
    from: `Ada Lovelace <${ADA}>`,
    labels: [String.raw`\Sent`],
    thread: "900",
  }),
  letter("Your receipt", []),
  letter("Daily, labelled", [...ONE_CLICK, DAILY], {
    date: "2026-12-01T09:00:00Z",
    labels: ["Reading"],
  }),
  letter("Weekly", [...ONE_CLICK, WEEKLY], { date: "2026-11-02T09:00:00Z" }),
  letter("No list", ["List-Unsubscribe: <https://news.example/page>"]),
  letter("Daily, in spam", [...ONE_CLICK, DAILY], { place: "spam" }),
  letter("Daily, in the trash", [...ONE_CLICK, DAILY], { place: "trash" }),
];

const open = async (
  messages: readonly Seed[],
  quirks: Quirks = {},
  hidden: readonly string[] = []
) => {
  const gmail = await fakeGmail(
    [ADA, WORK].map((email) => ({
      email,
      hidden,
      labels: ["Reading"],
      messages,
      password: PASSWORD,
      quirks,
    }))
  );

  const handler = testApp({ ...gmail.env, ...internet.env });

  const send = async (path: string, cookie: string, body?: Payload) =>
    await handler(
      new Request(`${MAIL}/${path}`, {
        headers: { "content-type": "application/json", cookie },
        ...(body !== undefined && {
          body: JSON.stringify(body),
          method: "POST",
        }),
      })
    );

  const cookies = await Promise.all(
    [ADA, WORK].map(async (email) => {
      const connected = await send("accounts", "", {
        appPassword: PASSWORD,
        email,
      });

      return connected.headers.getSetCookie()[0]?.split(";")[0] ?? "";
    })
  );

  const ask = async (path: string, body?: Payload) =>
    await send(path, cookies.join("; "), body);

  internet.posted();

  return {
    end: async (
      action: (typeof SubscriptionEnd.Type)["action"],
      key:
        | typeof daily
        | (Omit<typeof daily, "list"> & { readonly list: null }) = daily
    ) => await ask(`subscriptions/end?account=${ADA}`, { ...key, action }),
    list: async (account = ADA, sender = "") => {
      const response = await ask(
        `subscriptions?account=${account}${sender === "" ? "" : `&sender=${sender}`}`
      );

      return decodeList(await response.json());
    },
    subjectsIn: async (folder: string, account = ADA) => {
      const response = await ask(
        `conversations?folder=${folder}&account=${account}`
      );

      return decodeMail(await response.json())
        .conversations.map(({ subject }) => subject)
        .toSorted();
    },
  };
};

const LEFT = [
  "No list",
  "Re: Daily, years ago",
  "Weekly",
  "Your receipt",
] as const;

const KEPT = ["Daily, labelled", ...LEFT];

describe("/api/mail/subscriptions", () => {
  it.each([
    ["by the header", {}],
    [
      "by reading each message, when the search misses them",
      {
        blindTo: "list-unsubscribe",
      },
    ],
  ])(
    "lists each subscription once, wherever its mail is but in Spam and Trash, %s",
    async (_how, quirks) => {
      const { list } = await open(mail, quirks);
      const { inboxOnly, since, subscriptions } = await list();

      expect({ inboxOnly, since }).toStrictEqual({
        inboxOnly: false,
        since: null,
      });
      expect(subscriptions).toMatchObject([
        {
          ...daily,
          count: 2,
          date: new Date("2026-12-01T09:00:00Z"),
          name: "The News",
          way: { _tag: "OneClick" },
        },
        { count: 1, list: "weekly.news.example" },
        {
          count: 1,
          list: null,
          way: { _tag: "Page", url: "https://news.example/page" },
        },
      ]);
    }
  );

  it("says how far back it looked when time runs out, and looks further when asked again", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });

    const { list } = await open(
      [
        letter("Daily, years ago", [...ONE_CLICK, DAILY]),
        ...copies(900, (index) =>
          letter(`${index}`, [], { date: "2026-12-02T09:00:00Z" })
        ),
      ],
      {
        blindTo: "list-unsubscribe",
        onFetch: () => {
          vi.setSystemTime(Date.now() + SLOW_MS);
        },
      }
    );

    await expect(list()).resolves.toMatchObject({
      since: new Date("2026-12-02T09:00:00Z"),
      subscriptions: [],
    });

    await expect(list()).resolves.toMatchObject({
      since: null,
      subscriptions: [{ count: 1 }],
    });
  });

  it("gives the subscriptions of one sender alone", async () => {
    const { list } = await open([
      ...mail,
      letter("Other", ONE_CLICK, { from: "other.letters@news.example" }),
    ]);

    const { subscriptions } = await list(ADA, "Letters@news.example");

    expect(subscriptions.map(({ address }) => address)).toStrictEqual([
      daily.address,
      daily.address,
      daily.address,
    ]);
  });
});

describe("/api/mail/subscriptions/end", () => {
  it("unsubscribes once by the newest message, and trashes that mail alone, in that account alone", async () => {
    internet.pages.set("news.example/leave", () => new Response("Bye"));
    const { end, list, subjectsIn } = await open(mail);

    const response = await end("UnsubscribeAndTrash");

    await expect(response.json()).resolves.toStrictEqual({ moved: 2 });
    expect(internet.posted()).toHaveLength(1);
    await expect(
      Promise.all([
        subjectsIn("all"),
        subjectsIn("trash"),
        subjectsIn("trash", WORK),
      ])
    ).resolves.toStrictEqual([
      LEFT,
      ["Daily, in the trash", "Daily, labelled", "Daily, years ago"],
      ["Daily, in the trash"],
    ]);
    await expect(list()).resolves.toMatchObject({
      subscriptions: [{ list: "weekly.news.example" }, { list: null }],
    });
  });

  it("moves more than 500 messages", async () => {
    const { end, list } = await open(
      copies(1100, (index) => letter(`${index}`, [...ONE_CLICK, DAILY]))
    );

    const response = await end("Trash");

    await expect(response.json()).resolves.toStrictEqual({ moved: 1100 });
    await expect(list()).resolves.toMatchObject({ subscriptions: [] });
  });

  it("moves nothing when the sender refuses, nor when only asked to unsubscribe", async () => {
    internet.pages.set(
      "news.example/leave",
      () => new Response("No", { status: 500 })
    );
    const { end, subjectsIn } = await open(mail);

    const refused = await end("UnsubscribeAndTrash");

    expect(refused.status).toBe(502);
    await expect(refused.json()).resolves.toStrictEqual({
      _tag: "UnsubscribeFailed",
    });

    internet.pages.set("news.example/leave", () => new Response("Bye"));
    const alone = await end("Unsubscribe");

    await expect(alone.json()).resolves.toStrictEqual({ moved: 0 });
    await expect(subjectsIn("trash")).resolves.toStrictEqual([
      "Daily, in the trash",
    ]);
    await expect(subjectsIn("all")).resolves.toHaveLength(KEPT.length);
  });

  it("still unsubscribes when Gmail hides the trash, and sends nothing when the mail is to go there", async () => {
    internet.pages.set("news.example/leave", () => new Response("Bye"));
    const { end } = await open(mail, {}, ["[Gmail]/Corbeille"]);

    const both = await end("UnsubscribeAndTrash");

    await expect(both.json()).resolves.toStrictEqual({
      _tag: "FolderNotFound",
    });
    expect(internet.posted()).toStrictEqual([]);

    const alone = await end("Unsubscribe");

    await expect(alone.json()).resolves.toStrictEqual({ moved: 0 });
    expect(internet.posted()).toHaveLength(1);
  });

  it.each([
    ["spaces in a row", "<weekly  \tnews>", "weekly news"],
    ["characters no reader sees", "<week\u{200B}ly\u{2060}>", "weekly"],
    ["no end", `<${"\u{1F4F0}".repeat(400)}>`, "\u{1F4F0}".repeat(300)],
    ["nothing to see", "<\u{200B}>", null],
  ])(
    "gives a list whose name has %s a name that can be copied, and ends it by that name",
    async (_what, written, list) => {
      const { end, list: read } = await open([
        letter("News", [...ONE_CLICK, `List-Id: ${written}`]),
      ]);

      await expect(read()).resolves.toMatchObject({
        subscriptions: [{ list }],
      });

      const response = await end("Trash", { ...daily, list });

      await expect(response.json()).resolves.toStrictEqual({ moved: 1 });
    }
  );

  it("says when the mail did not move after the unsubscribing, and moves it without a second one", async () => {
    internet.pages.set("news.example/leave", () => new Response("Bye"));
    const { end } = await open(mail, { refusedMoves: 1 });

    const halfway = await end("UnsubscribeAndTrash");

    await expect(halfway.json()).resolves.toStrictEqual({
      _tag: "MailNotMoved",
    });

    const again = await end("Trash");

    await expect(again.json()).resolves.toStrictEqual({ moved: 2 });
    expect(internet.posted()).toHaveLength(1);
  });

  it("does nothing for a subscription that is not there", async () => {
    const { end } = await open(mail);

    const response = await end("UnsubscribeAndTrash", {
      ...daily,
      list: "monthly.news.example",
    });

    expect(response.status).toBe(404);
    expect(internet.posted()).toStrictEqual([]);
  });
});
