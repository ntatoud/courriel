import { Schema } from "effect";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { Folder } from "@courriel/contracts/mail/folder";
import type { OutgoingMessage } from "@courriel/contracts/mail/outgoing-message";

import { MAIL } from "#/test/connect.ts";
import { fakeGmail } from "#/test/fake-gmail.ts";
import type { Seed } from "#/test/gmail/store.ts";
import { testApp } from "#/test/harness.ts";

const decodeConversation = Schema.decodeUnknownSync(Conversation);

const decodeAccounts = Schema.decodeUnknownSync(
  Schema.Array(Schema.Struct({ email: Schema.String }))
);

const decodeFolders = Schema.decodeUnknownSync(Schema.Array(Folder));

const decodeDraft = Schema.decodeUnknownSync(
  Schema.Struct({ messageId: Schema.String })
);

const decodeHeld = Schema.decodeUnknownSync(
  Schema.Array(
    Schema.Struct({
      id: Schema.String,
      messages: Schema.Array(Schema.String),
      unread: Schema.Array(Schema.String),
    })
  )
);

const decodeList = Schema.decodeUnknownSync(ConversationList);

const ACCOUNTS = `${MAIL}/accounts`;

const email = "ada@example.com";
const grace = { address: "grace@example.com", name: "Grace Hopper" };
const me = { address: email, name: "Ada Lovelace" };

const SEEN = String.raw`\Seen`;
const INBOX = String.raw`\Inbox`;

const mail = (headers: Readonly<Record<string, string>>, body: string) =>
  [
    ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`),
    "",
    body,
  ].join("\r\n");

const fromGrace = {
  From: "Grace Hopper <grace@example.com>",
  To: "Ada Lovelace <ada@example.com>",
};

const invoice = mail(
  {
    ...fromGrace,
    "Content-Type": 'multipart/mixed; boundary="mixed"',
    "List-Unsubscribe":
      "<mailto:leave@example.com>, <https://example.com/leave>",
    "Message-ID": "<invoice@example.com>",
    Subject: "Invoice",
  },
  [
    "--mixed",
    'Content-Type: multipart/related; boundary="related"',
    "",
    "--related",
    "Content-Type: text/html; charset=iso-8859-1",
    "Content-Transfer-Encoding: quoted-printable",
    "",
    '<style>p{color:red}</style><p>R=E9gl=\r\n=E9</p><img src=3D"cid:logo">',
    "--related",
    "Content-Type: image/png",
    "Content-ID: <logo>",
    "Content-Disposition: inline",
    "Content-Transfer-Encoding: base64",
    "",
    "AAEC",
    "--related--",
    "--mixed",
    "Content-Type: text/html; name=page.html",
    'Content-Disposition: attachment; filename="page.html"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from("<script>alert(1)</script>").toString("base64"),
    "--mixed--",
    "",
  ].join("\r\n")
);

const reply = mail(
  {
    From: "Ada Lovelace <ada@example.com>",
    "In-Reply-To": "<invoice@example.com>",
    Subject: "Re: Invoice",
    To: "Grace Hopper <grace@example.com>",
  },
  "Thanks Grace"
);

const OLD = 45;

const old = Array.from({ length: OLD }, (_, index) => ({
  date: "2026-11-01T10:00:00Z",
  flags: [SEEN],
  labels: [INBOX],
  source: mail({ ...fromGrace, Subject: `Old ${index + 1}` }, "Old"),
  thread: String(index + 1),
}));

const messages = [
  ...old,
  {
    date: "2026-11-30T15:04:00Z",
    labels: [INBOX, "Work/Bills"],
    source: invoice,
    thread: "900",
  },
  {
    date: "2026-12-01T09:00:00Z",
    flags: [SEEN],
    labels: [String.raw`\Sent`],
    source: reply,
    thread: "900",
  },
  {
    date: "2026-12-02T09:00:00Z",
    place: "spam" as const,
    source: mail({ ...fromGrace, Subject: "Win" }, "Win"),
    thread: "901",
  },
];

const password = "abcdefghijklmnop";
const workEmail = "ada@engines.example";

const account = async ({
  categories = "sorted",
  hidden = [],
  mails = messages,
  ...refusal
}: {
  readonly categories?: "ignored" | "refused" | "sorted";
  readonly hidden?: readonly string[];
  readonly imap?: string;
  readonly mails?: readonly Seed[];
  readonly smtp?: string;
} = {}) => {
  const gmail = await fakeGmail([
    {
      categories,
      email,
      hidden,
      labels: ["Work/Bills"],
      messages: mails,
      password,
      refusal,
    },
    {
      email: workEmail,
      messages: [
        {
          date: "2026-12-03T09:00:00Z",
          labels: [INBOX],
          source: mail({ ...fromGrace, Subject: "Mill" }, "Mill"),
          thread: "900",
        },
      ],
      password,
    },
  ]);

  return { gmail, handler: testApp(gmail.env) };
};

const connect = async (
  handler: ReturnType<typeof testApp>,
  appPassword: string,
  { address = email, cookie = "" } = {}
) =>
  await handler(
    new Request(ACCOUNTS, {
      body: JSON.stringify({ appPassword, email: address }),
      headers: { "content-type": "application/json", cookie },
      method: "POST",
    })
  );

const cookieJar = (initial: Readonly<Record<string, string>> = {}) => {
  const kept = new Map(Object.entries(initial));

  return {
    header: () =>
      [...kept].map(([name, value]) => `${name}=${value}`).join("; "),
    take: (response: Response) => {
      for (const line of response.headers.getSetCookie()) {
        const [pair = ""] = line.split(";");
        const [name = "", value = ""] = pair.split("=");

        if (line.includes("Max-Age=0")) {
          kept.delete(name);
        } else {
          kept.set(name, value);
        }
      }
    },
  };
};

const of = (path: string, address: string) =>
  `${MAIL}/${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams({ account: address }).toString()}`;

type Body =
  | typeof ConversationChange.Encoded
  | typeof OutgoingMessage.Encoded
  | { readonly messageId: string }
  | { readonly name: string; readonly to?: string };

const connected = async (options?: Parameters<typeof account>[0]) => {
  const { gmail, handler } = await account(options);
  const response = await connect(handler, "abcd efgh ijkl mnop");
  const [cookie = ""] = response.headers.getSetCookie();
  const headers = { cookie: cookie.split(";")[0] ?? "" };

  const get = async (path: string) =>
    await handler(new Request(of(path, email), { headers }));

  const list = async (query: string) => {
    const answer = await get(`conversations?${query}`);

    return decodeList(await answer.json());
  };

  const post = async (path: string, body: Body) =>
    await handler(
      new Request(of(path, email), {
        body: JSON.stringify(body),
        headers: { ...headers, "content-type": "application/json" },
        method: "POST",
      })
    );

  return {
    change: async (body: typeof ConversationChange.Encoded) =>
      await post("conversations/changes", body),
    cookie,
    get,
    gmail,
    handler,
    list,
    post,
  };
};

type Connected = Awaited<ReturnType<typeof connected>>;

describe("/api/mail/accounts", () => {
  it("keeps the account in a cookie no page script can read", async () => {
    const { cookie } = await connected();

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
  });

  it("keeps nothing when Gmail refuses the password", async () => {
    const { handler } = await account();
    const response = await connect(handler, "wrong");

    expect(response.status).toBe(403);
    expect(response.headers.getSetCookie()).toStrictEqual([]);
  });

  it.each([
    "folders",
    "conversations?folder=inbox",
    "conversations/900?folder=inbox",
    "messages/46/attachments/2?folder=inbox",
  ])("shows no mail of an account that is not connected: %s", async (path) => {
    const { cookie, handler } = await connected();

    const response = await handler(
      new Request(of(path, workEmail), { headers: { cookie } })
    );

    expect(response.status).toBe(401);
  });

  it.each([
    [403, "NO [AUTHENTICATIONFAILED] Invalid credentials (Failure)"],
    [403, "NO [ALERT] Invalid credentials (Failure)"],
    [403, "NO [ALERT] Application-specific password required (Failure)"],
    [502, "NO [ALERT] Too many simultaneous connections. (Failure)"],
    [502, "NO [ALERT] Account exceeded command or bandwidth limits. (Failure)"],
    [502, "NO [OVERQUOTA] Account exceeded command or bandwidth limits."],
    [502, "NO [UNAVAILABLE] Temporary authentication failure"],
    [502, "NO [INUSE] Mailbox in use"],
    [502, "NO Lookup failed"],
    [502, "BAD Server busy"],
  ])("answers %i to a login Gmail answers: %s", async (status, imap) => {
    const { handler } = await account({ imap });
    const response = await connect(handler, password);

    expect(response.status).toBe(status);
  });

  it("tells Gmail out of reach from a refused password", async () => {
    const response = await connect(
      testApp({ COURRIEL_IMAP_URL: "imap://127.0.0.1:1" }),
      password
    );

    expect(response.status).toBe(502);
  });
});

const browser = async (initial?: Readonly<Record<string, string>>) => {
  const { gmail, handler } = await account();
  const jar = cookieJar(initial);

  const ask = async (url: string, init: RequestInit = {}) => {
    const response = await handler(
      new Request(url, { ...init, headers: { cookie: jar.header() } })
    );

    jar.take(response);

    return response;
  };

  return {
    add: async (address: string, appPassword = password) => {
      const response = await connect(handler, appPassword, {
        address,
        cookie: jar.header(),
      });

      jar.take(response);

      return response;
    },
    ask,
    connected: async () => {
      const response = await ask(ACCOUNTS);

      return decodeAccounts(await response.json()).map(
        ({ email: address }) => address
      );
    },
    gmail,
    jar,
    subjects: async (address: string, query = "folder=inbox") => {
      const response = await ask(of(`conversations?${query}`, address));

      return decodeList(await response.json()).conversations.map(
        ({ subject }) => subject
      );
    },
  };
};

describe("/api/mail/accounts, several", () => {
  it("reads the mail of the account each request names, and of no other", async () => {
    const { add, connected: listed, subjects } = await browser();
    await add(email);
    await add(workEmail);

    await expect(listed()).resolves.toStrictEqual([email, workEmail]);
    await expect(subjects(workEmail)).resolves.toStrictEqual(["Mill"]);
    await expect(subjects(email)).resolves.not.toContain("Mill");
  });

  it("disconnects one and keeps the others", async () => {
    const { add, ask, connected: listed, subjects } = await browser();
    await add(email);
    await add(workEmail);

    await ask(of("accounts", email), { method: "DELETE" });

    await expect(listed()).resolves.toStrictEqual([workEmail]);
    await expect(subjects(workEmail)).resolves.toStrictEqual(["Mill"]);
  });

  it("replaces the password of an address already there, in its place, however it is written", async () => {
    const { add, connected: listed, jar } = await browser();
    await add(email);
    await add(workEmail);
    await add("Ada@Example.com", "abcd efgh ijkl mnop");

    await expect(listed()).resolves.toStrictEqual([email, workEmail]);
    expect(jar.header()).toContain(encodeURIComponent("abcd efgh ijkl mnop"));
  });

  it("keeps connected who was before accounts had a cookie each, until they disconnect", async () => {
    const {
      add,
      ask,
      connected: listed,
      subjects,
    } = await browser({
      "mail-account": encodeURIComponent(
        JSON.stringify({ appPassword: password, email: "Ada@example.com" })
      ),
    });

    await add(workEmail);

    await expect(listed()).resolves.toStrictEqual([email, workEmail]);
    await expect(subjects(email)).resolves.toContain("Invoice");

    await add(email);
    await ask(of("accounts", email), { method: "DELETE" });

    await expect(listed()).resolves.toStrictEqual([workEmail]);
  });

  it("watches an account over one connection", async () => {
    const { add, ask, gmail, subjects } = await browser();
    await add(workEmail);
    const before = gmail.logins.get(workEmail) ?? 0;

    await ask(of("folders", workEmail));
    await subjects(workEmail, "folder=inbox&background=true");

    expect(gmail.logins.get(workEmail)).toBe(before + 1);
  });
});

describe("/api/mail, reading", () => {
  let mailbox: Connected;

  beforeEach(async () => {
    mailbox = await connected();
  });

  it("lists Gmail's folders by their role, whatever their name, then the labels", async () => {
    const folders = await mailbox.get("folders");

    await expect(folders.json()).resolves.toMatchObject([
      { id: "inbox", total: OLD + 1, unread: 1 },
      { id: "starred" },
      { id: "important" },
      { id: "sent" },
      { id: "drafts" },
      { id: "all" },
      { id: "spam", total: 1 },
      { id: "trash" },
      { id: "label:Work/Bills", name: "Work/Bills", role: null },
    ]);
  });

  it("lists a folder by conversation, a reply filed elsewhere included, a page at a time", async () => {
    const first = await mailbox.list("folder=inbox");
    const second = await mailbox.list(`folder=inbox&before=${first.next}`);

    expect(first.conversations).toHaveLength(40);
    expect(first.conversations[0]).toMatchObject({
      count: 2,
      date: new Date("2026-11-30T15:04:00Z"),
      folders: ["inbox", "label:Work/Bills", "sent"],
      hasAttachments: true,
      id: "900",
      senders: [grace, me],
      snippet: "Thanks Grace",
      subject: "Invoice",
      unread: true,
    });
    expect(second.conversations).toHaveLength(OLD + 1 - 40);
    expect(second.next).toBeNull();
  });

  it("searches with the operators of Gmail", async () => {
    await expect(
      mailbox.list("folder=all&search=from:grace%20is:unread")
    ).resolves.toMatchObject({ conversations: [{ id: "900" }], next: null });
    await expect(
      mailbox.list("folder=all&search=nothing")
    ).resolves.toMatchObject({ conversations: [], next: null });
  });

  it("reads a conversation: its text decoded, its images embedded, its files apart", async () => {
    const response = await mailbox.get("conversations/900?folder=inbox");

    await expect(response.json()).resolves.toMatchObject({
      messages: [
        {
          attachments: [{ name: "page.html", part: "2" }],
          from: grace,
          html: '<style>p{color:red}</style><p>Réglé</p><img src="data:image/png;base64,AAEC">',
          messageId: "<invoice@example.com>",
          received: true,
          unread: true,
          unsubscribe: { _tag: "Mail" },
        },
        {
          received: false,
          references: ["<invoice@example.com>"],
          text: "Thanks Grace",
          to: [grace],
        },
      ],
      subject: "Invoice",
    });
  });

  it("serves a file as a download a browser never runs", async () => {
    const conversation = await mailbox.get("conversations/900?folder=inbox");

    const {
      messages: [message],
    } = decodeConversation(await conversation.json());

    const response = await mailbox.get(
      `messages/${message?.uid}/attachments/2?folder=inbox`
    );

    await expect(response.text()).resolves.toBe("<script>alert(1)</script>");
    expect(response.headers.get("content-type")).toBe(
      "application/octet-stream"
    );
    expect(response.headers.get("content-disposition")).toContain(
      "attachment; filename*=UTF-8''page.html"
    );
  });

  it.each([
    "conversations/900?folder=trash",
    "conversations?folder=label:Gone",
    "messages/1/attachments/9?folder=inbox",
  ])("says what is gone: %s", async (path) => {
    const response = await mailbox.get(path);

    expect(response.status).toBe(404);
  });
});

const SNIPPET_BYTES = 4096;

const receivedQuotedPrintable = async (type: string, encoded: string) =>
  await connected({
    mails: [
      {
        date: "2026-12-04T09:00:00Z",
        labels: [INBOX],
        source: mail(
          {
            ...fromGrace,
            "Content-Transfer-Encoding": "quoted-printable",
            "Content-Type": `${type}; charset=utf-8`,
            Subject: "Encoded",
          },
          encoded
        ),
        thread: "1",
      },
    ],
  });

describe.each([
  ["text/html", "html"],
  ["text/plain", "text"],
] as const)("/api/mail, reading quoted-printable %s", (type, field) => {
  it.each([
    ["Bonjour =\r\nNo=C3=A9", "Bonjour Noé"],
    ["Bonjour =\nNo=C3=A9", "Bonjour Noé"],
    ["Bonjour\t=\r\nNo=C3=A9", "Bonjour\tNoé"],
    ["Bonjour=20=\r\nNo=C3=A9", "Bonjour Noé"],
    ["Bonjour= \r\nNo=C3=A9", "BonjourNoé"],
    ["Bonjour=\t \nNo=C3=A9", "BonjourNoé"],
    ["Bonjour = \r\nNo=C3=A9", "Bonjour Noé"],
    ["R=C3=A9gl=\r\n=C3=A9", "Réglé"],
    ["R=C3=A9gl=\n=C3=A9", "Réglé"],
    ["Facture id=5", "Facture id=5"],
    ["Facture id=A", "Facture id=A"],
    ["Total = ", "Total = "],
  ])("shows %j as %j", async (encoded, shown) => {
    const { get, list } = await receivedQuotedPrintable(type, encoded);
    const conversation = await get("conversations/1?folder=inbox");

    await expect(conversation.json()).resolves.toMatchObject({
      messages: [{ [field]: shown }],
    });
    await expect(list("folder=inbox")).resolves.toMatchObject({
      conversations: [{ snippet: shown.replace("\t", " ").trim() }],
    });
  });

  it.each([
    ["=", "\r\nsuite"],
    ["= ", "\r\nsuite"],
    ["=\t ", "\nsuite"],
    ["=\r", "\nsuite"],
    ["= \r", "\nsuite"],
    ["=3", "D"],
  ])("ends no snippet with the %j its cut leaves", async (left, rest) => {
    const { list } = await receivedQuotedPrintable(
      type,
      `${"Bonjour".padEnd(SNIPPET_BYTES - left.length)}${left}${rest}`
    );

    await expect(list("folder=inbox")).resolves.toMatchObject({
      conversations: [{ snippet: "Bonjour" }],
    });
  });
});

const GROUPED = "grouped=promotions&grouped=social&grouped=forums";

const FIRST_HOUR = Date.UTC(2026, 10, 1);
const HOUR_MS = 3_600_000;

const inboxOf = (
  mails: readonly (readonly [thread: string, category: string, from?: string])[]
) =>
  mails.map(([thread, category, from = "grace"], index) => ({
    category,
    date: new Date(FIRST_HOUR + index * HOUR_MS).toISOString(),
    labels: [INBOX],
    source: mail(
      { From: `${from}@example.com`, Subject: `${thread} ${category}` },
      "Hello"
    ),
    thread,
  }));

const CATEGORIES = ["primary", "promotions", "social"] as const;

const MANY = 150;

const pagesOf = async (
  { list }: Pick<Connected, "list">,
  query: string,
  before: number | null = null
): Promise<readonly string[]> => {
  const { conversations, next } = await list(
    before === null ? query : `${query}&before=${before}`
  );

  const ids = conversations.map(({ id }) => id);

  return next === null
    ? ids
    : [...ids, ...(await pagesOf({ list }, query, next))];
};

describe("/api/mail/folders", () => {
  it.each([
    { hidden: [], what: "Gmail shows All Mail" },
    { hidden: ["[Gmail]/Tous les messages"], what: "Gmail hides All Mail" },
  ])(
    "counts an unread conversation once, in the inbox when it is of Primary, when $what",
    async ({ hidden }) => {
      const mails = inboxOf([
        ["letter", "primary"],
        ["letter", "primary"],
        ["read", "primary"],
        ["offer", "promotions"],
        ["offer", "promotions"],
        ["scam", "primary"],
        ["scam", "primary"],
      ]);

      const { get, list } = await connected({
        hidden,
        mails: mails.map((each) => ({
          ...each,
          flags: each.thread === "read" ? [SEEN] : [],
          labels: each.thread === "scam" ? [] : [INBOX, "Work/Bills"],
          place: each.thread === "scam" ? "spam" : "all",
        })),
      });

      const answer = await get("folders");
      const folders = decodeFolders(await answer.json());

      const countOf = (id: string) =>
        folders.find((folder) => folder.id === id);

      expect(["inbox", "label:Work/Bills", "spam"].map(countOf)).toMatchObject([
        { total: 5, unread: 1 },
        { total: 5, unread: 2 },
        { total: 2, unread: 1 },
      ]);

      const { conversations } = await list("folder=inbox");

      expect(
        conversations.map(({ id, unreadIn }) => [id, unreadIn.toSorted()])
      ).toStrictEqual([
        ["offer", ["label:Work/Bills"]],
        ["read", []],
        ["letter", ["inbox", "label:Work/Bills"]],
      ]);
    }
  );
});

describe("/api/mail/conversations, with categories grouped", () => {
  it("shows each conversation in the inbox or in its group, in the one of its newest message, across pages", async () => {
    const mailbox = await connected({
      mails: inboxOf([
        ["moved-in", "promotions"],
        ["moved-out", "primary"],
        ["between", "social"],
        ...Array.from(
          { length: MANY },
          (_, index) =>
            [String(index), CATEGORIES[index % 3] ?? "primary"] as const
        ),
        ["between", "promotions"],
        ["moved-out", "promotions"],
        ["moved-in", "primary"],
      ]),
    });

    const [inbox, promotions, social] = await Promise.all(
      ["inbox", "category:promotions", "category:social"].map(
        async (folder) => await pagesOf(mailbox, `folder=${folder}&${GROUPED}`)
      )
    );

    expect(inbox?.slice(0, 2)).toStrictEqual(["moved-in", "147"]);
    expect(promotions?.slice(0, 2)).toStrictEqual(["moved-out", "between"]);
    expect(
      [inbox, promotions, social, [inbox, promotions, social].flat()].map(
        (ids) => new Set(ids).size
      )
    ).toStrictEqual([MANY / 3 + 1, MANY / 3 + 2, MANY / 3, MANY + 3]);
  });

  it("tells of each group what is new in it, and of none that is empty", async () => {
    const { list } = await connected({
      mails: inboxOf([
        ["1", "promotions", "shop"],
        ["2", "promotions", "books"],
        ["3", "social", "chess"],
        ["4", "updates", "parcel"],
        ["5", "primary"],
      ]),
    });

    const { conversations, groups } = await list(`folder=inbox&${GROUPED}`);

    expect(conversations.map(({ id }) => id)).toStrictEqual(["5", "4"]);
    expect(groups).toMatchObject([
      {
        category: "promotions",
        date: new Date(FIRST_HOUR + HOUR_MS),
        senders: [
          { address: "books@example.com" },
          { address: "shop@example.com" },
        ],
        unread: 2,
      },
      { category: "social", unread: 1 },
    ]);
  });

  it("tells where each conversation counts as unread", async () => {
    const mails = inboxOf([
      ["archived", "primary"],
      ["archived", "primary"],
      ["offer", "promotions"],
      ["letter", "primary"],
    ]);

    const { list } = await connected({
      mails: mails.map((each, index) => ({
        ...each,
        flags: index === 1 ? [SEEN] : [],
        labels: index === 0 ? ["Work/Bills"] : [INBOX],
      })),
    });

    const { conversations } = await list("folder=inbox");

    expect(conversations).toMatchObject([
      { id: "letter", primary: true, unreadIn: ["inbox"] },
      { id: "offer", primary: false, unreadIn: [] },
      { id: "archived", primary: true, unreadIn: ["label:Work/Bills"] },
    ]);
  });

  it("keeps the inbox whole with no category grouped", async () => {
    const { list } = await connected({
      mails: inboxOf([
        ["1", "promotions"],
        ["2", "primary"],
      ]),
    });

    const whole = await list("folder=inbox");

    expect(whole.conversations.map(({ id }) => id)).toStrictEqual(["2", "1"]);
    expect(whole).not.toHaveProperty("groups");
  });

  it.each(["ignored", "refused"] as const)(
    "shows the whole inbox when a category search is %s",
    async (categories) => {
      const { get, list } = await connected({
        categories,
        mails: inboxOf([
          ["1", "promotions"],
          ["2", "primary"],
          ["2", "primary"],
        ]),
      });

      const { conversations, groups } = await list(`folder=inbox&${GROUPED}`);
      const folders = await get("folders");

      expect(conversations.map(({ id }) => id)).toStrictEqual(["2", "1"]);
      expect(groups).toStrictEqual([]);
      await expect(folders.json()).resolves.toMatchObject([
        { id: "inbox", unread: 2 },
        ...Array.from({ length: 8 }, () => ({})),
      ]);
    }
  );

  it("counts and names unread mail where its conversation is, whatever the category of the unread message", async () => {
    const mails = inboxOf([
      ["promotion", "promotions"],
      ["answered", "promotions"],
      ["answered", "promotions"],
      ["joined", "primary"],
      ["parcel", "updates"],
      ["read", "promotions"],
      ["joined", "promotions"],
      ["answered", "primary"],
      ["promotion", "promotions"],
    ]);

    const { get, list } = await connected({
      mails: mails.map((each, index) => ({
        ...each,
        flags: index < 5 ? [] : [SEEN],
      })),
    });

    const { groups } = await list(`folder=inbox&${GROUPED}`);

    const [folders, held] = await Promise.all([
      get("folders"),
      get(`conversation-ids?folder=category:promotions&${GROUPED}`),
    ]);

    expect(groups).toMatchObject([{ category: "promotions", unread: 2 }]);
    expect(decodeFolders(await folders.json())[0]).toMatchObject({
      total: 9,
      unread: 1,
    });
    expect(decodeHeld(await held.json())).toStrictEqual([
      { id: "promotion", messages: ["9", "1"], unread: ["1"] },
      { id: "joined", messages: ["7", "4"], unread: ["4"] },
      { id: "read", messages: ["6"], unread: [] },
    ]);
  });

  it.each([
    {
      back: { _tag: "MarkRead", read: false },
      go: { _tag: "MarkRead", read: true },
      left: [{ id: "club", unread: false }],
      named: "unread",
    },
    {
      back: { _tag: "File", add: ["inbox"], remove: [] },
      go: { _tag: "File", add: [], remove: ["inbox"] },
      left: [],
      named: "messages",
    },
  ] as const)(
    "does $go._tag to the whole of a group, and takes it back to the message",
    async ({ back, go, left, named }) => {
      const { change, get, list } = await connected({
        mails: inboxOf([
          ["club", "promotions"],
          ["club", "promotions"],
          ["club", "promotions"],
          ["club", "promotions"],
          ["club", "primary"],
        ]).map((each, index) => ({
          ...each,
          flags: index === 4 ? [SEEN] : [],
          labels:
            [[], [INBOX], [INBOX], [INBOX], [String.raw`\Sent`]][index] ?? [],
        })),
      });

      const folder = "category:promotions";
      const ids = await get(`conversation-ids?folder=${folder}&${GROUPED}`);
      const [held] = decodeHeld(await ids.json());
      const before = await list(`folder=inbox&${GROUPED}`);
      const on = { folder, ids: ["club"], messages: held?.[named] ?? [] };

      expect(before).toMatchObject({
        conversations: [],
        groups: [{ category: "promotions", unread: 3 }],
      });

      await change({ ...on, action: go });

      await expect(list(`folder=${folder}&${GROUPED}`)).resolves.toMatchObject({
        conversations: left,
      });

      await change({ ...on, action: back });

      await expect(list(`folder=inbox&${GROUPED}`)).resolves.toStrictEqual(
        before
      );
    }
  );

  it("narrows the groups to what is sought", async () => {
    const { list } = await connected({
      mails: inboxOf([
        ["1", "promotions", "shop"],
        ["2", "social", "chess"],
        ["3", "primary"],
      ]),
    });

    const { conversations, groups } = await list(
      `folder=inbox&search=from:shop&${GROUPED}`
    );

    expect(conversations).toStrictEqual([]);
    expect(groups).toMatchObject([{ category: "promotions" }]);
  });

  it("names every conversation a group holds, whatever the pages, and no other", async () => {
    const { change, get } = await connected({
      mails: inboxOf([
        ["moved-in", "promotions"],
        ...Array.from(
          { length: MANY },
          (_, index) => [String(index), "promotions"] as const
        ),
        ["moved-in", "primary"],
      ]),
    });

    await change({
      action: { _tag: "MarkRead", read: true },
      folder: "category:promotions",
      ids: ["0"],
    });

    const answer = await get(
      `conversation-ids?folder=category:promotions&${GROUPED}`
    );

    const held = decodeHeld(await answer.json());

    expect(held).toHaveLength(MANY);
    expect(held.filter(({ unread }) => unread.length === 0)).toMatchObject([
      { id: "0" },
    ]);
    expect(held.map(({ id }) => id)).not.toContain("moved-in");
  });

  it("names the messages alone when told the unread are not wanted", async () => {
    const { get } = await connected({
      mails: inboxOf([["club", "promotions"]]),
    });

    const answer = await get(
      `conversation-ids?folder=category:promotions&withoutUnread=true&${GROUPED}`
    );

    expect(decodeHeld(await answer.json())).toMatchObject([
      { id: "club", unread: [] },
    ]);
  });
});

describe("/api/mail/conversations/changes", () => {
  let mailbox: Connected;

  const idsIn = async (folder: string) => {
    const { conversations } = await mailbox.list(`folder=${folder}`);

    return conversations.map(({ id }) => id);
  };

  const mark = async (read: boolean) =>
    await mailbox.change({
      action: { _tag: "MarkRead", read },
      folder: "inbox",
      ids: ["900"],
    });

  const unreadInInbox = async () => {
    const folders = await mailbox.get("folders");

    return decodeFolders(await folders.json())[0]?.unread;
  };

  beforeEach(async () => {
    mailbox = await connected();
  });

  it("archives a conversation, and takes it back", async () => {
    const file = { folder: "inbox", ids: ["900"] };

    const response = await mailbox.change({
      ...file,
      action: { _tag: "File", add: [], remove: ["inbox"] },
    });

    expect(response.status).toBe(204);
    await expect(idsIn("inbox")).resolves.not.toContain("900");
    await expect(idsIn("all")).resolves.toContain("900");

    await mailbox.change({
      ...file,
      action: { _tag: "File", add: ["inbox"], remove: [] },
    });

    await expect(idsIn("inbox")).resolves.toContain("900");
  });

  it("trashes a whole conversation, and restores it with its labels", async () => {
    await mailbox.change({
      action: { _tag: "Trash" },
      folder: "inbox",
      ids: ["900", "45"],
    });

    await expect(idsIn("trash")).resolves.toStrictEqual(["900", "45"]);
    await expect(idsIn("all")).resolves.not.toContain("900");

    await mailbox.change({
      action: { _tag: "Restore", folders: ["inbox", "label:Work/Bills"] },
      folder: "trash",
      ids: ["900"],
    });

    await expect(idsIn("trash")).resolves.toStrictEqual(["45"]);
    await expect(idsIn("label:Work/Bills")).resolves.toStrictEqual(["900"]);
  });

  it("deletes for good only what is already in the trash", async () => {
    const remove = { action: { _tag: "Delete" }, ids: ["901"] } as const;
    const refused = await mailbox.change({ ...remove, folder: "inbox" });

    expect(refused.status).toBe(404);
    await expect(idsIn("spam")).resolves.toStrictEqual(["901"]);

    await mailbox.change({ ...remove, folder: "spam" });

    await expect(idsIn("spam")).resolves.toStrictEqual([]);
  });

  it("marks and stars a conversation", async () => {
    const on = { folder: "inbox", ids: ["900"] };

    await mailbox.change({ ...on, action: { _tag: "MarkRead", read: true } });
    await mailbox.change({ ...on, action: { _tag: "Star", starred: true } });

    await expect(mailbox.list("folder=starred")).resolves.toMatchObject({
      conversations: [{ id: "900", starred: true, unread: false }],
    });

    await mailbox.change({ ...on, action: { _tag: "MarkRead", read: false } });
    await mailbox.change({ ...on, action: { _tag: "Star", starred: false } });

    await expect(
      mailbox.list("folder=all&search=is:unread")
    ).resolves.toMatchObject({
      conversations: [{ id: "900", starred: false, unread: true }],
    });
  });

  it("counts in the inbox again a conversation the User answered last, marked unread", async () => {
    await mark(true);
    await expect(unreadInInbox()).resolves.toBe(0);

    await mark(false);
    await expect(unreadInInbox()).resolves.toBe(1);
  });

  it("keeps one connection for each kind of read, a conversation opened over one apart from the lists", async () => {
    const logins = mailbox.gmail.logins.get(email) ?? 0;

    await mailbox.list("folder=inbox");
    await mailbox.list("folder=all");
    await mailbox.get("conversations/900?folder=inbox");
    await mailbox.get("conversations/900?folder=inbox");

    expect(mailbox.gmail.logins.get(email)).toBe(logins + 2);
  });

  it("downloads files over a connection apart, so that no read waits for them", async () => {
    await mailbox.get("conversations/900?folder=inbox");
    const logins = mailbox.gmail.logins.get(email) ?? 0;

    await mailbox.get("messages/1/attachments/2?folder=inbox");
    await mailbox.get("messages/1/attachments/3?folder=inbox");

    expect(mailbox.gmail.logins.get(email)).toBe(logins + 1);
  });
});

describe("/api/mail, writing", () => {
  let mailbox: Connected;

  beforeEach(async () => {
    mailbox = await connected();
  });

  const written = {
    bcc: [{ address: "hidden@example.com", name: "" }],
    cc: [],
    files: [
      {
        content: Buffer.from("Hello").toString("base64"),
        name: "note.txt",
        type: "text/plain",
      },
    ],
    forwarded: [],
    html: "<p>See <b>you</b></p>",
    inReplyTo: "<invoice@example.com>",
    references: ["<invoice@example.com>"],
    replaces: null,
    subject: "Re: Invoice",
    text: "See you",
    to: [grace],
  };

  const keep = async (replaces: string | null) => {
    const response = await mailbox.post("drafts", { ...written, replaces });

    return decodeDraft(await response.json()).messageId;
  };

  const readThread = async () => {
    const response = await mailbox.get("conversations/900?folder=inbox");

    return decodeConversation(await response.json()).messages;
  };

  it.each([
    [403, "535 5.7.8 Username and Password not accepted"],
    [403, "534 5.7.9 Application-specific password required"],
    [502, "454 4.7.0 Too many login attempts, please try again later"],
    [502, "454 4.7.0 Temporary authentication failure"],
    [502, "421 4.7.0 Try again later, closing connection"],
  ])("answers %i to a send Gmail answers: %s", async (status, smtp) => {
    const { post } = await connected({ smtp });
    const response = await post("messages", written);

    expect(response.status).toBe(status);
  });

  it("sends a reply under the name of the User, in its conversation, its hidden recipients hidden", async () => {
    const response = await mailbox.post("messages", written);

    expect(response.status).toBe(204);

    const thread = await readThread();

    expect(thread.at(-1)).toMatchObject({
      attachments: [{ name: "note.txt", type: "text/plain" }],
      bcc: [],
      draft: false,
      from: me,
      html: "<p>See <b>you</b></p>",
      references: ["<invoice@example.com>"],
      text: "See you",
      to: [grace],
    });
  });

  it("forwards a file of a message already in the account", async () => {
    const [invoiced] = await readThread();

    await mailbox.post("messages", {
      ...written,
      files: [],
      forwarded: [{ folder: "inbox", part: "2", uid: invoiced?.uid ?? 0 }],
    });

    const after = await readThread();

    expect(after.at(-1)?.attachments).toMatchObject([
      { name: "page.html", type: "text/html" },
    ]);
  });

  it.each([
    [
      "a quoted message",
      '<p>See</p><img src="data:image/png;base64,AAEC" alt="">',
    ],
    [
      "a signature",
      '<p>See</p><h2 style="margin:0">Ada</h2><p><a href="https://example.com"><img src="data:image/png;base64,AAEC" alt="a > b" width="120" style="width:120px"></a></p><p>Engines</p>',
    ],
  ])("sends the images of %s along, in their place", async (_whose, html) => {
    await mailbox.post("messages", { ...written, html });

    const thread = await readThread();

    expect(thread.at(-1)).toMatchObject({
      attachments: [{ name: "note.txt" }],
      html,
    });
  });

  it("keeps a draft whole, replaces it, then sends it and leaves none behind", async () => {
    const messageId = await keep(await keep(null));
    const drafts = await mailbox.list("folder=drafts");
    const thread = await readThread();

    expect(drafts.conversations).toMatchObject([{ id: "900" }]);
    expect(thread.at(-1)).toMatchObject({
      bcc: written.bcc,
      draft: true,
      messageId,
    });

    await mailbox.post("messages", { ...written, replaces: messageId });

    await expect(mailbox.list("folder=drafts")).resolves.toMatchObject({
      conversations: [],
    });
    await expect(mailbox.list("folder=trash")).resolves.toMatchObject({
      conversations: [],
    });
  });

  it("deletes a draft for good, and no other message", async () => {
    const messageId = await keep(null);

    await mailbox.post("drafts/discard", { messageId });
    await mailbox.post("drafts/discard", {
      messageId: "<invoice@example.com>",
    });

    await expect(readThread()).resolves.toHaveLength(2);
  });

  it("keeps the star and the unread mark given to a conversation when its draft is deleted", async () => {
    const messageId = await keep(null);
    const on = { folder: "inbox", ids: ["900"] };
    await mailbox.change({ ...on, action: { _tag: "MarkRead", read: true } });

    await mailbox.change({ ...on, action: { _tag: "Star", starred: true } });
    await mailbox.change({ ...on, action: { _tag: "MarkRead", read: false } });
    await mailbox.post("drafts/discard", { messageId });

    const thread = await readThread();

    expect(thread).toMatchObject([
      { starred: false, unread: true },
      { starred: true, unread: false },
    ]);
  });

  it("deletes a draft over the connection that reads, so that the next read is without it", async () => {
    await readThread();
    const logins = mailbox.gmail.logins.get(email) ?? 0;

    await mailbox.post("drafts/discard", { messageId: "<none@example.com>" });

    expect(mailbox.gmail.logins.get(email)).toBe(logins);
  });

  it("tells a recipient Gmail refuses, and keeps the draft", async () => {
    const messageId = await keep(null);

    const response = await mailbox.post("messages", {
      ...written,
      bcc: [],
      replaces: messageId,
      to: [{ address: "grace@nowhere.invalid", name: "" }],
    });

    expect(response.status).toBe(422);
    await expect(mailbox.list("folder=drafts")).resolves.toMatchObject({
      conversations: [{ id: "900" }],
    });
  });

  it("lists who the User writes to, the most written to first", async () => {
    await mailbox.post("messages", {
      ...written,
      bcc: [],
      cc: [{ address: "GRACE@example.com", name: "" }],
      to: [{ address: "linus@example.com", name: "Linus" }],
    });

    const response = await mailbox.get("contacts");

    await expect(response.json()).resolves.toStrictEqual([
      { address: "GRACE@example.com", name: "Grace Hopper" },
      { address: "linus@example.com", name: "Linus" },
    ]);
  });
});

describe("/api/mail/labels", () => {
  let mailbox: Connected;

  beforeEach(async () => {
    mailbox = await connected();
  });

  const labels = async () => {
    const response = await mailbox.get("folders");

    return decodeFolders(await response.json()).flatMap(({ name, role }) =>
      role === null ? [name] : []
    );
  };

  it("adds a label, its accents kept, and renames it with those under it", async () => {
    await mailbox.post("labels", { name: " Été " });
    await mailbox.post("labels", { name: "Été/Corse" });
    await mailbox.post("labels/rename", { name: "Été", to: "Vacances" });

    await expect(labels()).resolves.toStrictEqual([
      "Vacances",
      "Vacances/Corse",
      "Work/Bills",
    ]);
  });

  it("deletes a label and keeps its messages", async () => {
    const response = await mailbox.post("labels/delete", {
      name: "Work/Bills",
    });

    expect(response.status).toBe(204);
    await expect(labels()).resolves.toStrictEqual([]);
    await expect(
      mailbox.list("folder=all&search=is:unread")
    ).resolves.toMatchObject({ conversations: [{ id: "900" }] });
  });

  it("refuses a name in use, one of Gmail's, and to touch Gmail's own folders", async () => {
    const answers = await Promise.all([
      mailbox.post("labels", { name: "Work/Bills" }),
      mailbox.post("labels", { name: "Inbox" }),
      mailbox.post("labels/rename", { name: "INBOX", to: "Old" }),
      mailbox.post("labels/delete", { name: "[Gmail]/Corbeille" }),
      mailbox.post("labels/delete", { name: "Nothing" }),
    ]);

    expect(answers.map(({ status }) => status)).toStrictEqual([
      409, 409, 409, 409, 409,
    ]);
  });
});
