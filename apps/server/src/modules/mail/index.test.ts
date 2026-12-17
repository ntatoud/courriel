import { Schema } from "effect";
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import { ConversationList } from "@courriel/contracts/mail/conversation-list";
import { Folder } from "@courriel/contracts/mail/folder";
import type { OutgoingMessage } from "@courriel/contracts/mail/outgoing-message";

import { fakeGmail } from "#/test/fake-gmail.ts";
import { testApp } from "#/test/harness.ts";

const decodeConversation = Schema.decodeUnknownSync(Conversation);

const decodeFolders = Schema.decodeUnknownSync(Schema.Array(Folder));

const decodeDraft = Schema.decodeUnknownSync(
  Schema.Struct({ messageId: Schema.String })
);

const decodeList = Schema.decodeUnknownSync(ConversationList);

const MAIL = "http://localhost/api/mail";
const ACCOUNT = `${MAIL}/account`;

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

const account = async () => {
  const gmail = await fakeGmail({
    email,
    labels: ["Work/Bills"],
    messages,
    password,
  });

  return { gmail, handler: testApp(gmail.env) };
};

const connect = async (
  handler: ReturnType<typeof testApp>,
  appPassword: string
) =>
  await handler(
    new Request(ACCOUNT, {
      body: JSON.stringify({ appPassword, email }),
      headers: { "content-type": "application/json" },
      method: "POST",
    })
  );

type Body =
  | typeof ConversationChange.Encoded
  | typeof OutgoingMessage.Encoded
  | { readonly messageId: string }
  | { readonly name: string; readonly to?: string };

const connected = async () => {
  const { gmail, handler } = await account();
  const response = await connect(handler, "abcd efgh ijkl mnop");
  const [cookie = ""] = response.headers.getSetCookie();
  const headers = { cookie: cookie.split(";")[0] ?? "" };

  const get = async (path: string) =>
    await handler(new Request(`${MAIL}/${path}`, { headers }));

  const list = async (query: string) => {
    const answer = await get(`conversations?${query}`);

    return decodeList(await answer.json());
  };

  const post = async (path: string, body: Body) =>
    await handler(
      new Request(`${MAIL}/${path}`, {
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

describe("/api/mail/account", () => {
  it("keeps the account in a cookie no page script can read, and forgets it", async () => {
    const { cookie, get, handler } = await connected();
    const kept = await get("account");

    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    await expect(kept.json()).resolves.toStrictEqual({ email });

    const left = await handler(new Request(ACCOUNT, { method: "DELETE" }));

    expect(left.headers.getSetCookie()[0]).toContain("Max-Age=0");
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
  ])("shows no mail without an account: %s", async (path) => {
    const { handler } = await account();
    const response = await handler(new Request(`${MAIL}/${path}`));

    expect(response.status).toBe(401);
  });

  it("tells Gmail out of reach from a refused password", async () => {
    const response = await connect(
      testApp({ COURRIEL_IMAP_URL: "imap://127.0.0.1:1" }),
      password
    );

    expect(response.status).toBe(502);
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
          unread: true,
          unsubscribe: "https://example.com/leave",
        },
        {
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

describe("/api/mail/conversations/changes", () => {
  let mailbox: Connected;

  const idsIn = async (folder: string) => {
    const { conversations } = await mailbox.list(`folder=${folder}`);

    return conversations.map(({ id }) => id);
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

  it("keeps one connection for each kind of read", async () => {
    const { logins } = mailbox.gmail.stats;

    await mailbox.list("folder=inbox");
    await mailbox.list("folder=all");
    await mailbox.get("conversations/900?folder=inbox");

    expect(mailbox.gmail.stats.logins).toBe(logins + 1);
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

  it("sends the images of a quoted message along", async () => {
    const html = '<p>See</p><img src="data:image/png;base64,AAEC" alt="">';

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
