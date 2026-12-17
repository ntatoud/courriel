import { createHash } from "node:crypto";

import { describe, expect, it } from "vite-plus/test";

import { fakeGmail } from "#/test/fake-gmail.ts";
import { fakeInternet } from "#/test/fake-internet.ts";
import { testApp } from "#/test/harness.ts";

const internet = await fakeInternet();

const MAIL = "http://localhost/api/mail";
const email = "ada@example.com";
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const TOO_LARGE = 200_000;

const file = (type: string, content: string) => () =>
  new Response(content, { headers: { "content-type": type } });

const movedTo = (location: string) => () =>
  new Response(null, { headers: { location }, status: 302 });

const gravatarOf = (address: string) =>
  `gravatar.com/avatar/${createHash("sha256").update(address).digest("hex")}`;

const open = async (sources: readonly string[] = []) => {
  const gmail = await fakeGmail([
    {
      email,
      messages: sources.map((source, index) => ({
        date: "2026-12-01T09:00:00Z",
        labels: [String.raw`\Inbox`],
        source,
        thread: String(index + 1),
      })),
      password: "abcdefghijklmnop",
    },
  ]);

  const handler = testApp({ ...gmail.env, ...internet.env });

  const connected = await handler(
    new Request(`${MAIL}/accounts`, {
      body: JSON.stringify({ appPassword: "abcdefghijklmnop", email }),
      headers: { "content-type": "application/json" },
      method: "POST",
    })
  );

  const cookie = connected.headers.getSetCookie()[0]?.split(";")[0] ?? "";

  return async (path: string, query: Readonly<Record<string, string>>) =>
    await handler(
      new Request(
        `${MAIL}/${path}?${new URLSearchParams({ account: email, ...query }).toString()}`,
        { headers: { cookie } }
      )
    );
};

const ask = await open();

const pictureOf = async (address: string, authenticated = true) => {
  const response = await ask("sender-picture", {
    address,
    ...(authenticated && { authenticated: "true" }),
  });

  return {
    asked: internet.asked(),
    headers: response.headers,
    shown: response.status === 204 ? null : await response.text(),
  };
};

const publish = (domain: string, logo: string) => {
  internet.records.set(`default._bimi.${domain}`, `v=BIMI1; l=${logo}; a=`);
};

describe("/api/mail/sender-picture", () => {
  it("serves the logo of a brand, which a browser runs nothing of, and asks for it once", async () => {
    publish("brand.example", "https://logos.example/brand.svg");
    internet.pages.set("logos.example/brand.svg", file("image/svg+xml", SVG));

    const { asked, headers, shown } = await pictureOf("news@brand.example");

    expect(shown).toBe(SVG);
    expect(asked).toStrictEqual([
      "default._bimi.brand.example",
      "logos.example/brand.svg",
    ]);
    expect(Object.fromEntries(headers)).toMatchObject({
      "content-disposition": "attachment",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-type": "image/svg+xml",
      "x-content-type-options": "nosniff",
    });
    await expect(pictureOf("sales@brand.example")).resolves.toMatchObject({
      asked: [],
      shown: SVG,
    });
  });

  it("finds the logo of the organization for a sender under it", async () => {
    publish("shop.co.uk", "https://logos.example/shop.svg");
    internet.pages.set("logos.example/shop.svg", file("image/svg+xml", SVG));

    const { shown } = await pictureOf("news@mail.shop.co.uk");

    expect(shown).toBe(SVG);
  });

  it("shows the Gravatar of who has no logo, and remembers who has neither", async () => {
    internet.pages.set(
      gravatarOf("grace@person.example"),
      file("image/png", "grace")
    );

    await expect(pictureOf("Grace@person.example")).resolves.toMatchObject({
      shown: "grace",
    });
    await expect(pictureOf("nobody@person.example")).resolves.toMatchObject({
      asked: [gravatarOf("nobody@person.example")],
      shown: null,
    });
    await expect(pictureOf("nobody@person.example")).resolves.toMatchObject({
      asked: [],
      shown: null,
    });
  });

  it.each([
    { address: "ceo@forged.example", authenticated: false },
    { address: "ada@gmail.com", authenticated: true },
    { address: "ada@yahoo.co.uk", authenticated: true },
    { address: "ada@libero.it", authenticated: true },
    { address: "ada@virgilio.it", authenticated: true },
    { address: "ada@rediffmail.com", authenticated: true },
    { address: "ada@inbox.lv", authenticated: true },
    { address: "ada@mail.ee", authenticated: true },
  ])(
    "asks for no logo for $address, authenticated: $authenticated",
    async ({ address, authenticated }) => {
      publish(address.split("@")[1] ?? "", "https://logos.example/brand.svg");

      await expect(pictureOf(address, authenticated)).resolves.toMatchObject({
        asked: [gravatarOf(address)],
        shown: null,
      });
    }
  );

  it.each([
    ["no https", "http://logos.example/brand.svg"],
    ["another port", "https://logos.example:8443/brand.svg"],
    ["an address of this machine", "https://127.0.0.1/brand.svg"],
    ["the same in IPv6", "https://[::1]/brand.svg"],
    ["a name that leads to this machine", "https://v4-local.example/a.svg"],
    ["to the local network", "https://v4-private.example/a.svg"],
    ["to a cloud's metadata", "https://v4-metadata.example/a.svg"],
    ["the same in IPv6", "https://v6-mapped.example/a.svg"],
    ["to a local IPv6", "https://v6-local.example/a.svg"],
    ["a redirect to one", "https://logos.example/to-private"],
    ["a redirect out of https", "https://logos.example/to-http"],
    ["redirects without end", "https://logos.example/loop"],
    ["a file too large", "https://logos.example/large.svg"],
    ["a page", "https://logos.example/page.html"],
  ])("refuses a logo behind %s", async (_what, logo) => {
    internet.addresses.set("v4-local.example", "127.0.0.1");
    internet.addresses.set("v4-private.example", "192.168.1.1");
    internet.addresses.set("v4-metadata.example", "169.254.169.254");
    internet.addresses.set("v6-mapped.example", "::ffff:a00:1");
    internet.addresses.set("v6-local.example", "fd00::1");

    for (const host of internet.addresses.keys()) {
      internet.pages.set(`${host}/a.svg`, file("image/svg+xml", SVG));
    }

    internet.pages.set(
      "logos.example/to-private",
      movedTo("https://v4-private.example/a.svg")
    );
    internet.pages.set(
      "logos.example/to-http",
      movedTo("http://logos.example/brand.svg")
    );
    internet.pages.set("logos.example/loop", movedTo("/loop"));
    internet.pages.set(
      "logos.example/large.svg",
      file("image/svg+xml", SVG.padEnd(TOO_LARGE))
    );
    internet.pages.set("logos.example/page.html", file("text/html", SVG));

    const domain = `${createHash("md5").update(logo).digest("hex")}.example`;
    publish(domain, logo);

    const { asked, shown } = await pictureOf(`news@${domain}`);

    expect(shown).toBeNull();
    expect(asked.filter((page) => page.startsWith("v"))).toStrictEqual([]);
  });

  it("takes a logo its host calls encoded, as S3 does, but is not", async () => {
    internet.pages.set(
      "logos.example/s3.svg",
      () =>
        new Response(SVG, {
          headers: {
            "content-encoding": "base64",
            "content-type": "image/svg+xml",
          },
        })
    );
    publish("s3.example", "https://logos.example/s3.svg");

    await expect(pictureOf("news@s3.example")).resolves.toMatchObject({
      shown: SVG,
    });
  });

  it("follows a redirect to a logo", async () => {
    internet.pages.set("logos.example/brand.svg", file("image/svg+xml", SVG));
    internet.pages.set("logos.example/moved", movedTo("/brand.svg"));
    publish("moved.example", "https://logos.example/moved");

    await expect(pictureOf("news@moved.example")).resolves.toMatchObject({
      shown: SVG,
    });
  });
});

const GMAIL = "mx.google.com";
const passes = "dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=bank.com";
const fails = "dmarc=fail (p=NONE sp=NONE dis=NONE) header.from=bank.com";

const results = (...values: readonly string[]) =>
  values.map((value) => `Authentication-Results: ${value}`);

const readMessage = async (
  headers: readonly string[],
  from = "news@bank.com"
) => {
  const read = await open([
    [...headers, `From: Bank <${from}>`, "Subject: Hi", "", "Hi"].join("\r\n"),
  ]);

  return await read("conversations/1", { folder: "inbox" });
};

describe("/api/mail/conversations/:id, authenticated", () => {
  it.each([
    ["Gmail says so", true, results(`${GMAIL};\r\n       spf=pass; ${passes}`)],
    [
      "for an address under the domain Gmail names",
      true,
      results(`${GMAIL}; ${passes}`),
      "news@mail.bank.com",
    ],
    [
      "Gmail says so beside a signature it quotes",
      true,
      results(
        `${GMAIL};\r\n       dkim=pass header.i=@bank.com header.s=s1 header.b="Ab/+c=";\r\n       spf=pass (google.com: domain of "a;b"@bank.com designates 192.0.2.1 as permitted sender) smtp.mailfrom="a;b"@bank.com;\r\n       ${passes}`
      ),
    ],
    ["nobody says so", false, []],
    ["Gmail says no", false, results(`${GMAIL}; ${fails}`)],
    ["someone else says so", false, results(`mx.evil.com; ${passes}`)],
    [
      "someone else says so under Gmail's name, below what it says",
      false,
      results(`${GMAIL}; ${fails}`, `${GMAIL}; ${passes}`),
    ],
    [
      "someone else is named after Gmail",
      false,
      results(`mx.google.com.evil.com; ${passes}`),
    ],
    [
      "the sender wrote it in the address Gmail quotes",
      false,
      results(
        `${GMAIL}; spf=pass smtp.mailfrom="a; ${passes} "@evil.com; ${fails}`
      ),
    ],
    [
      "Gmail says so of another domain",
      false,
      results(`${GMAIL}; ${passes.replace("bank.com", "evil.com")}`),
    ],
  ])("when %s: %s", async (_case, expected, headers, from?: string) => {
    const response = await readMessage(headers, from);

    await expect(response.json()).resolves.toMatchObject({
      messages: [{ authenticated: expected }],
    });
  });

  it.each([
    `dkim=pass header.i="; ${passes} "@evil.com`,
    `spf=pass smtp.mailfrom="; ${passes}; "@evil.com`,
    String.raw`spf=pass smtp.mailfrom="\"; ${passes}; "@evil.com`,
    `spf=pass (google.com: domain of "); ${passes}; ("@evil.com designates 192.0.2.1 as permitted sender)`,
    `spf=pass (google.com: domain of ; ${passes}; @evil.com)`,
    `spf=pass (a (nested) comment; ${passes}; )`,
    `spf=pass smtp.mailfrom="; ${passes};`,
    `spf=pass smtp.mailfrom=x ${passes}`,
  ])("when the only verdict is the sender's: %s", async (quoted) => {
    const response = await readMessage(results(`${GMAIL}; ${quoted}`));

    await expect(response.json()).resolves.toMatchObject({
      messages: [{ authenticated: false }],
    });
  });
});
