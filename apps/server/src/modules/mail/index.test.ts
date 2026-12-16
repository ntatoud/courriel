import { describe, expect, it } from "vite-plus/test";

import { testApp } from "#/test/harness.ts";
import { imapServer } from "#/test/imap-server.ts";

const ACCOUNT = "http://localhost/api/mail/account";
const MESSAGES = "http://localhost/api/mail/messages";

const email = "ada@example.com";
const from = { address: "grace@example.com", name: "Grace Hopper" };

const invoice = [
  "From: Grace Hopper <grace@example.com>",
  "To: Ada Lovelace <ada@example.com>",
  "Subject: Invoice",
  'Content-Type: multipart/mixed; boundary="mixed"',
  "",
  "--mixed",
  'Content-Type: multipart/related; boundary="related"',
  "",
  "--related",
  "Content-Type: text/html; charset=utf-8",
  "",
  '<p>Merci</p><img src="cid:logo">',
  "--related",
  "Content-Type: image/png",
  "Content-ID: <logo>",
  "Content-Disposition: inline",
  "Content-Transfer-Encoding: base64",
  "",
  "AAEC",
  "--related--",
  "--mixed",
  "Content-Type: application/pdf",
  'Content-Disposition: attachment; filename="invoice.pdf"',
  "Content-Transfer-Encoding: base64",
  "",
  "AAEC",
  "--mixed--",
  "",
].join("\r\n");

const older = Array.from({ length: 50 }, (_, index) => ({
  from,
  seen: true,
  source: "Subject: Old\r\n\r\nOld",
  subject: `Old ${index + 1}`,
  uid: index + 1,
}));

const newest = {
  from,
  seen: false,
  source: invoice,
  subject: "Invoice",
  uid: 900,
};

const gmail = await imapServer({
  email,
  messages: [...older, newest],
  password: "abcdefghijklmnop",
});

describe("/api/mail", () => {
  const handler = testApp({ COURRIEL_IMAP_URL: gmail.url });

  const connect = async (appPassword: string) =>
    await handler(
      new Request(ACCOUNT, {
        body: JSON.stringify({ appPassword, email }),
        headers: { "content-type": "application/json" },
        method: "POST",
      })
    );

  const connected = async () => {
    const response = await connect("abcd efgh ijkl mnop");
    const [cookie = ""] = response.headers.getSetCookie();
    const headers = { cookie: cookie.split(";")[0] ?? "" };

    return {
      cookie,
      get: async (url: string) => await handler(new Request(url, { headers })),
    };
  };

  it("keeps the account in a cookie no page script can read, and forgets it", async () => {
    const { cookie, get } = await connected();
    const account = await get(ACCOUNT);

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    await expect(account.json()).resolves.toStrictEqual({ email });

    const left = await handler(new Request(ACCOUNT, { method: "DELETE" }));

    expect(left.headers.getSetCookie()[0]).toContain("Max-Age=0");
  });

  it("keeps nothing when Gmail refuses the password", async () => {
    const response = await connect("wrong");

    expect(response.status).toBe(403);
    expect(response.headers.getSetCookie()).toStrictEqual([]);
  });

  it.each([`${MESSAGES}?page=1`, `${MESSAGES}/900`])(
    "shows no message without an account: %s",
    async (url) => {
      const response = await handler(new Request(url));

      expect(response.status).toBe(401);
    }
  );

  it("lists every message a page at a time, the newest first, over one connection", async () => {
    const { get } = await connected();
    const { logins } = gmail.stats;

    const first = await get(`${MESSAGES}?page=1`);
    const second = await get(`${MESSAGES}?page=2`);
    const beyond = await get(`${MESSAGES}?page=3`);

    await expect(first.json()).resolves.toMatchObject({
      messages: {
        0: { from, read: false, subject: "Invoice", uid: 900 },
        1: { read: true, subject: "Old 50" },
        length: 50,
      },
      total: 51,
    });
    await expect(second.json()).resolves.toMatchObject({
      messages: [{ subject: "Old 1" }],
    });
    await expect(beyond.json()).resolves.toStrictEqual({
      messages: [],
      total: 51,
    });
    expect(gmail.stats.logins).toBe(logins);
  });

  it("reads a message with the images it embeds, and names its attachments", async () => {
    const { get } = await connected();

    const response = await get(`${MESSAGES}/900`);

    await expect(response.json()).resolves.toMatchObject({
      attachments: ["invoice.pdf"],
      html: '<p>Merci</p><img src="data:image/png;base64,AAEC">',
      subject: "Invoice",
      to: [{ address: email, name: "Ada Lovelace" }],
    });
  });

  it("says a message is gone", async () => {
    const { get } = await connected();

    const response = await get(`${MESSAGES}/901`);

    expect(response.status).toBe(404);
  });
});

describe("/api/mail, with Gmail out of reach", () => {
  const handler = testApp({ COURRIEL_IMAP_URL: "imap://127.0.0.1:1" });

  it("says so instead of refusing the password", async () => {
    const response = await handler(
      new Request(ACCOUNT, {
        body: JSON.stringify({ appPassword: "abcdefghijklmnop", email }),
        headers: { "content-type": "application/json" },
        method: "POST",
      })
    );

    expect(response.status).toBe(502);
  });
});
