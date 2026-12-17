import { Schema } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { Conversation } from "@courriel/contracts/mail/conversation";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";

import { fakeGmail } from "#/test/fake-gmail.ts";
import { fakeInternet } from "#/test/fake-internet.ts";
import type { Seed } from "#/test/gmail/store.ts";
import { testApp } from "#/test/harness.ts";

const decodeConversation = Schema.decodeUnknownSync(Conversation);
const decodeList = Schema.decodeUnknownSync(ConversationList);

const internet = await fakeInternet();

const MAIL = "http://localhost/api/mail";
const ADA = "ada@example.com";
const WORK = "ada@engines.example";
const PASSWORD = "abcdefghijklmnop";

const INBOX = String.raw`\Inbox`;
const SENT = "1";

const ONE_CLICK = "List-Unsubscribe-Post: List-Unsubscribe=One-Click";

const letter = (headers: readonly string[], place: Seed["place"] = "all") => ({
  date: "2026-12-01T09:00:00Z",
  labels: [INBOX],
  place,
  source: [
    ...headers,
    "From: The Letter <letters@news.example>",
    "Subject: No. 214",
    "",
    "Hello",
  ].join("\r\n"),
  thread: "900",
});

const sentBefore: Seed = {
  date: "2026-11-01T09:00:00Z",
  labels: [String.raw`\Sent`],
  source: "From: Ada Lovelace <ada@example.com>\r\nSubject: Hi\r\n\r\nHi",
  thread: SENT,
};

const open = async (headers: readonly string[], place?: Seed["place"]) => {
  const gmail = await fakeGmail(
    [ADA, WORK].map((email) => ({
      email,
      messages: [sentBefore, letter(headers, place)],
      password: PASSWORD,
    }))
  );

  const handler = testApp({ ...gmail.env, ...internet.env });

  const connect = async (email: string) => {
    const connected = await handler(
      new Request(`${MAIL}/accounts`, {
        body: JSON.stringify({ appPassword: PASSWORD, email }),
        headers: { "content-type": "application/json" },
        method: "POST",
      })
    );

    return connected.headers.getSetCookie()[0]?.split(";")[0] ?? "";
  };

  const cookies = await Promise.all([ADA, WORK].map(connect));

  const ask = async (path: string, account: string, method = "GET") =>
    await handler(
      new Request(
        `${MAIL}/${path}${path.includes("?") ? "&" : "?"}account=${account}`,
        { headers: { cookie: cookies.join("; ") }, method }
      )
    );

  const read = async (path: string, account: string) => {
    const response = await ask(path, account);

    return decodeConversation(await response.json()).messages[0];
  };

  const folder = place ?? "inbox";
  const message = await read(`conversations/900?folder=${folder}`, ADA);
  internet.posted();

  return {
    sentBy: async (account: string) => {
      const response = await ask("conversations?folder=sent", account);
      const { conversations } = decodeList(await response.json());

      return await Promise.all(
        conversations
          .filter(({ id }) => id !== SENT)
          .map(
            async ({ id }) =>
              await read(`conversations/${id}?folder=sent`, account)
          )
      );
    },
    unsubscribe: async (account = ADA) =>
      await ask(
        `messages/${message?.uid}/unsubscribe?folder=${folder}`,
        account,
        "POST"
      ),
    way: message?.unsubscribe,
  };
};

describe("/api/mail/messages/:uid/unsubscribe", () => {
  it("posts the one click a sender asks for, with nothing of the User", async () => {
    internet.pages.set("news.example/leave", () => new Response("Bye"));

    const { unsubscribe, way } = await open([
      "list-unsubscribe: <mailto:leave@news.example>,\r\n <https://news.example/\r\n leave?id=42>",
      "LIST-UNSUBSCRIBE-POST: List-Unsubscribe=One-Click",
    ]);

    expect(way).toStrictEqual({ _tag: "OneClick" });

    const response = await unsubscribe();

    expect(response.status).toBe(204);

    const [sent, ...others] = internet.posted();

    expect(others).toStrictEqual([]);
    expect(sent).toMatchObject({
      body: "List-Unsubscribe=One-Click",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      url: "https://news.example/leave?id=42",
    });
    expect(Object.keys(sent?.headers ?? {})).not.toContain("cookie");
  });

  it("sends the message a mailto: asks for from the account that got the mail, and to nobody else it names", async () => {
    const { sentBy, unsubscribe, way } = await open([
      "List-Unsubscribe: <https://news.example/page>, <MAILTO:Leave+ada%2B1@news.example?Subject=leave+42%20now?id=7&cc=all@news.example&bcc=all@news.example&BODY=Please%0D%0Astop>",
    ]);

    expect(way).toStrictEqual({ _tag: "Mail" });

    const response = await unsubscribe(WORK);

    expect(response.status).toBe(204);
    await expect(sentBy(ADA)).resolves.toStrictEqual([]);

    await expect(sentBy(WORK)).resolves.toMatchObject([
      {
        bcc: [],
        cc: [],
        from: { address: WORK },
        html: null,
        subject: "leave+42 now?id=7",
        text: "Please\nstop",
        to: [{ address: "Leave+ada+1@news.example" }],
      },
    ]);
    expect(internet.posted()).toStrictEqual([]);
  });

  it("leaves the page of a sender to the User", async () => {
    const { unsubscribe, way } = await open([
      "List-Unsubscribe: <https://news.example/page>",
    ]);

    expect(way).toStrictEqual({
      _tag: "Page",
      url: "https://news.example/page",
    });

    const response = await unsubscribe();

    expect(response.status).toBe(502);
    expect(internet.posted()).toStrictEqual([]);
  });

  it.each([
    ["an error", () => new Response("No", { status: 500 })],
    ["nothing", () => Response.error()],
    [
      "a redirect, which it does not follow",
      () =>
        new Response(null, {
          headers: { location: "https://news.example/other" },
          status: 307,
        }),
    ],
  ])("fails when the sender answers %s", async (_what, answer) => {
    internet.pages.set("news.example/leave", answer);

    const { unsubscribe } = await open([
      "List-Unsubscribe: <https://news.example/leave>",
      ONE_CLICK,
    ]);

    const response = await unsubscribe();

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toStrictEqual({
      _tag: "UnsubscribeFailed",
    });
    expect(internet.posted()).toHaveLength(1);
  });

  it.each([
    ["an address of this machine", "https://127.0.0.1/leave"],
    ["a name that leads to the local network", "https://private.example/leave"],
    ["another port", "https://news.example:8443/leave"],
  ])("posts nothing to %s", async (_what, url) => {
    internet.addresses.set("private.example", "192.168.1.1");

    const { unsubscribe } = await open([
      `List-Unsubscribe: <${url}>`,
      ONE_CLICK,
    ]);

    const response = await unsubscribe();

    expect(response.status).toBe(502);
    expect(internet.posted()).toStrictEqual([]);
  });

  it.each([
    ["in Spam", "https://news.example/leave", "spam" as const],
    ["without https", "http://news.example/leave"],
    ["to several addresses", "mailto:a%2Cb@news.example"],
    ["that does not decode", "mailto:leave@news.example?subject=%E0%A4%A"],
  ])("offers no way out %s", async (_what, address, place?: "spam") => {
    const { unsubscribe, way } = await open(
      [`List-Unsubscribe: <${address}>`, ONE_CLICK],
      place
    );

    expect(way).toBeNull();

    const response = await unsubscribe();

    expect(response.status).toBe(502);
    expect(internet.posted()).toStrictEqual([]);
  });
});
