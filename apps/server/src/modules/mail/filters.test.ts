import { Schema } from "effect";
import { describe, expect, it } from "vite-plus/test";

import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { FilterProgress } from "@courriel/contracts/mail/mail-filter";
import type { FilterRun } from "@courriel/contracts/mail/mail-filter";

import { connectedCookie, MAIL } from "#/test/connect.ts";
import { fakeGmail } from "#/test/fake-gmail.ts";
import type { Seed } from "#/test/gmail/store.ts";
import { testApp } from "#/test/harness.ts";

type Run = typeof FilterRun.Encoded;

const decodeMail = Schema.decodeUnknownSync(ConversationList);

const decodeRun = Schema.decodeUnknownSync(
  Schema.Struct({ filed: Schema.Int, progress: FilterProgress })
);

const encodeProgress = Schema.encodeSync(FilterProgress);

const ADA = "ada@example.com";
const PASSWORD = "abcdefghijklmnop";
const INBOX = String.raw`\Inbox`;

const SHOP = "Le Shop <orders@shop.example>";
const GRACE = "Grace Hopper <grace@example.com>";

const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

const letter = (
  subject: string,
  {
    from = SHOP,
    to = ADA,
    ...seed
  }: Partial<Seed> & { readonly from?: string; readonly to?: string } = {}
) =>
  ({
    date: minutesAgo(5),
    labels: [INBOX],
    source: [
      `From: ${from}`,
      `To: ${to}`,
      `Subject: ${subject}`,
      "",
      "Hi",
    ].join("\r\n"),
    ...seed,
  }) satisfies Seed;

const filter = (given: Partial<Run["filters"][number]> = {}) => ({
  from: "orders@shop.example",
  keepsInbox: false,
  label: "Shop",
  subject: null,
  to: null,
  ...given,
});

const HOUR_AGO = { seen: [], since: minutesAgo(60) };

const open = async (messages: readonly Seed[]) => {
  const gmail = await fakeGmail([
    {
      email: ADA,
      labels: ["Shop", "Bills"],
      messages,
      password: PASSWORD,
    },
  ]);

  const handler = testApp(gmail.env);

  const headers = {
    "content-type": "application/json",
    cookie: await connectedCookie(handler, ADA, PASSWORD),
  };

  const post = async (
    path: string,
    body: Run | typeof ConversationChange.Encoded
  ) =>
    await handler(
      new Request(`${MAIL}/${path}?account=${ADA}`, {
        body: JSON.stringify(body),
        headers,
        method: "POST",
      })
    );

  return {
    list: async (folder: string) => {
      const response = await handler(
        new Request(
          `${MAIL}/conversations?${new URLSearchParams({ account: ADA, folder }).toString()}`,
          { headers }
        )
      );

      return decodeMail(await response.json()).conversations;
    },
    post,
    run: async (
      filters: Run["filters"],
      progress: Run["progress"] = HOUR_AGO
    ) => {
      const response = await post("filters/run", { filters, progress });
      const { filed, progress: next } = decodeRun(await response.json());

      return { filed, progress: encodeProgress(next) };
    },
  };
};

const subjectsOf = (conversations: readonly { readonly subject: string }[]) =>
  conversations.map(({ subject }) => subject);

describe("/api/mail/filters/run", () => {
  it("files what matches under the label, out of the inbox", async () => {
    const { list, run } = await open([
      letter("Order 12"),
      letter("Lunch", { from: GRACE }),
    ]);

    const { filed } = await run([filter()]);

    expect(filed).toBe(1);
    expect(subjectsOf(await list("label:Shop"))).toStrictEqual(["Order 12"]);
    expect(subjectsOf(await list("inbox"))).toStrictEqual(["Lunch"]);
  });

  it("leaves it in the inbox too when the filter keeps it there", async () => {
    const { list, run } = await open([letter("Order 12")]);

    await run([filter({ keepsInbox: true })]);

    expect(subjectsOf(await list("label:Shop"))).toStrictEqual(["Order 12"]);
    expect(subjectsOf(await list("inbox"))).toStrictEqual(["Order 12"]);
  });

  it("asks for all the words of a filter, and gives a message the label of each it matches", async () => {
    const { list, run } = await open([
      letter("Your invoice for May"),
      letter("Your order"),
    ]);

    await run([
      filter({ keepsInbox: true }),
      filter({ label: "Bills", subject: '"may (invoice' }),
    ]);

    expect(subjectsOf(await list("label:Bills"))).toStrictEqual([
      "Your invoice for May",
    ]);
    await expect(list("label:Shop")).resolves.toHaveLength(2);
    expect(subjectsOf(await list("inbox"))).toStrictEqual(["Your order"]);
  });

  it("looks for a word after a dash, and does not take all the mail without it", async () => {
    const { list, run } = await open([letter("Order 12"), letter("Lunch")]);

    await run([filter({ from: null, subject: "- -order" })]);

    expect(subjectsOf(await list("label:Shop"))).toStrictEqual(["Order 12"]);
  });

  it("finds mail by the address it was sent to", async () => {
    const { list, run } = await open([
      letter("To the team", { to: "team@example.com" }),
      letter("To Ada"),
    ]);

    await run([filter({ from: null, to: "team@example.com" })]);

    expect(subjectsOf(await list("label:Shop"))).toStrictEqual(["To the team"]);
  });

  it("leaves alone what came before the filter", async () => {
    const { list, run } = await open([
      letter("Order 11", { date: minutesAgo(90) }),
      letter("Order 12"),
    ]);

    const { filed } = await run([filter()]);

    expect(filed).toBe(1);
    expect(subjectsOf(await list("inbox"))).toStrictEqual(["Order 11"]);
  });

  it("leaves in the inbox the mail of a label that is gone", async () => {
    const { list, run } = await open([letter("Order 12")]);

    const { filed } = await run([filter({ label: "Deleted" })]);

    expect(filed).toBe(0);
    expect(subjectsOf(await list("inbox"))).toStrictEqual(["Order 12"]);
  });

  it("leaves in the inbox a message the User moves back there", async () => {
    const { list, post, run } = await open([
      letter("Order 12", { thread: "900" }),
    ]);

    const { progress } = await run([filter()]);

    await post("conversations/changes", {
      action: { _tag: "File", add: ["inbox"], remove: ["label:Shop"] },
      folder: "all",
      ids: ["900"],
    });

    const again = await run([filter()], progress);

    expect(again.filed).toBe(0);
    expect(subjectsOf(await list("inbox"))).toStrictEqual(["Order 12"]);
  });

  it("catches up on what came while the app was closed, then remembers only the last hour", async () => {
    const { run } = await open([
      letter("Order 10", { date: minutesAgo(60 * 70) }),
      letter("Order 12"),
    ]);

    const { filed, progress } = await run([filter()], {
      seen: [],
      since: minutesAgo(60 * 72),
    });

    expect(filed).toBe(2);
    expect(progress.seen).toHaveLength(1);
    expect(Date.parse(progress.since)).toBeGreaterThan(
      Date.parse(minutesAgo(61))
    );
  });

  it.each([{ from: null }, { from: "()" }, { from: " " }, { label: " " }])(
    "refuses a filter that would take all the mail, or file it nowhere: %o",
    async (given) => {
      const { list, post } = await open([letter("Order 12")]);

      const response = await post("filters/run", {
        filters: [filter(given)],
        progress: HOUR_AGO,
      });

      expect(response.status).toBe(400);
      await expect(list("inbox")).resolves.toHaveLength(1);
    }
  );
});
