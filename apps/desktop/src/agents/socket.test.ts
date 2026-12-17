import { once } from "node:events";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { request } from "node:http";
import type { IncomingMessage } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";

import { describe, expect, it, onTestFinished, vi } from "vite-plus/test";

import type { AgentChange } from "@courriel/contracts/agents";
import { Api } from "@courriel/contracts/api";
import type { ConversationChange } from "@courriel/contracts/mail/conversation-change";
import type { SubscriptionEnd } from "@courriel/contracts/mail/subscription-end";

import type { AskUser } from "#/agents/approval.ts";
import type { AskPage } from "#/agents/ask-page.ts";
import { agentGate } from "#/agents/gate.ts";
import { agentSocket } from "#/agents/socket.ts";

const ORIGIN = "https://courriel.localhost";

const ACCOUNT = "account=ada%40example.com";

const approve: AskUser = async () => await Promise.resolve("approved");

const openTo = async (
  answer: (request: Request) => Promise<Response> = async () =>
    await Promise.resolve(Response.json([])),
  {
    ask: askUser = approve,
    askPage = async () => await Promise.resolve(null),
    prepare,
  }: {
    ask?: AskUser;
    askPage?: AskPage;
    prepare?: () => Promise<void>;
  } = {}
) => {
  const directory = await mkdtemp(path.join(tmpdir(), "courriel-"));
  const reached: Request[] = [];
  const changes: (typeof AgentChange.Type)[] = [];

  const socket = agentSocket(
    directory,
    agentGate({
      answer: async (asked) => {
        reached.push(asked);

        return await answer(asked);
      },
      ask: askUser,
      askPage,
      onChange: (change) => {
        changes.push(change);
      },
      origin: ORIGIN,
    }),
    prepare
  );

  onTestFinished(async () => {
    await socket.set(false);
    await rm(directory, { recursive: true });
  });

  const file = path.join(directory, "agent.sock");

  const ask = async (
    method: string,
    at: string,
    {
      body = "",
      headers = {},
      signal,
    }: {
      body?: string;
      headers?: Readonly<Record<string, string>>;
      signal?: AbortSignal;
    } = {}
  ) => {
    const outgoing = request({
      headers: { ...headers },
      method,
      path: at,
      signal,
      socketPath: file,
    });

    const answered = Promise.withResolvers<IncomingMessage>();
    outgoing.once("response", answered.resolve);
    outgoing.once("error", answered.reject);

    outgoing.end(body);
    const incoming = await answered.promise;

    return {
      body: await text(incoming),
      headers: incoming.headers,
      status: incoming.statusCode,
    };
  };

  return { ask, changes, file, reached, socket };
};

const ALLOWED = new Set([
  "accounts",
  "attachment",
  "changeConversations",
  "conversation",
  "conversations",
  "createLabel",
  "deleteLabel",
  "endSubscription",
  "folders",
  "renameLabel",
  "subscriptions",
]);

const ENDPOINTS = Object.values(Api.groups).flatMap(({ endpoints }) =>
  Object.entries<{ readonly method: string; readonly path: string }>(
    endpoints
  ).map(([name, { method, path: at }]) => ({
    at: at.replaceAll(/:\w+/gu, "1"),
    method,
    name,
  }))
);

const change = (
  action: (typeof ConversationChange.Type)["action"],
  ids: readonly string[] = ["900"]
) => JSON.stringify({ action, folder: "inbox", ids });

const STAR = change({ _tag: "Star", starred: true });

const BODIES = new Map([
  ["changeConversations", STAR],
  ["deleteLabel", JSON.stringify({ name: "Work" })],
]);

const CHANGES = `/api/mail/conversations/changes?${ACCOUNT}`;

const DELETE_LABEL = `/api/mail/labels/delete?${ACCOUNT}`;

const TRASH = { body: change({ _tag: "Trash" }) };

const END = `/api/mail/subscriptions/end?${ACCOUNT}`;

const subscription = (list: string | null, way: string | null) => ({
  address: "letters@news.example",
  count: 12,
  date: null,
  list,
  name: "The News",
  way: way === null ? null : { _tag: way, url: "https://news.example/leave" },
});

const LISTED = {
  inboxOnly: false,
  since: null,
  subscriptions: [
    subscription("daily.news.example", "OneClick"),
    subscription("weekly.news.example", "Page"),
    subscription("monthly.news.example", null),
  ],
};

const end = (action: (typeof SubscriptionEnd.Type)["action"], list = "daily") =>
  JSON.stringify({
    action,
    address: "letters@news.example",
    list: `${list}.news.example`,
  });

const mailbox = async (asked: Request) => {
  const { pathname } = new URL(asked.url);
  const id = pathname.split("/").at(-1);

  if (id === "subscriptions") {
    return await Promise.resolve(Response.json(LISTED));
  }

  return await Promise.resolve(
    asked.method === "GET"
      ? Response.json({
          folders: ["inbox"],
          id,
          messages: [],
          subject: `Subject ${id}`,
        })
      : new Response(null, { status: 204 })
  );
};

const ignoredDialogs = () => {
  const shown = [1, 2].map(() => Promise.withResolvers<AbortSignal>());
  let count = 0;

  const ask: AskUser = async (_proposal, signal) => {
    shown[count]?.resolve(signal);
    count += 1;
    await once(signal, "abort");

    return "approved";
  };

  return { ask, first: shown[0]?.promise, second: shown[1]?.promise };
};

const SIGNATURE = `/agent/signature?${ACCOUNT}`;

const ENGINES = JSON.stringify({ markdown: "Engines" });

const REFUSED = { _tag: "SignatureRefused", reason: "ImageNew" } as const;

const NOT_READY = { _tag: "PageNotReady" };

const signedPage = () => {
  let signature = "Ada";

  const askPage: AskPage = async ({ ask }) => {
    if (ask._tag === "Check") {
      const written = "html" in ask ? ask.html : ask.markdown;

      return await Promise.resolve({
        _tag: "Proposal",
        before: signature,
        html: written,
        text: written,
      });
    }

    if (ask._tag === "Keep") {
      signature = ask.html;
    }

    return { _tag: "Signature", markdown: signature };
  };

  return { askPage, kept: () => signature };
};

const FILTERS = `/agent/filters?${ACCOUNT}`;

const filter = {
  from: "@shop.example",
  keepsInbox: false,
  label: "Work",
  subject: null,
  to: null,
};

const withFolders = async () =>
  await Promise.resolve(
    Response.json([
      { id: "label:Work", name: "Work", role: null, total: 0, unread: 0 },
    ])
  );

const filteringPage = () => {
  const asked: string[] = [];

  const askPage: AskPage = async ({ ask }) => {
    asked.push(ask._tag);

    return await Promise.resolve({
      _tag: "Filters",
      filters: [{ filter, id: "1" }],
    });
  };

  return { askPage, asked };
};

const writesOf = (reached: readonly Request[]) =>
  reached.filter(({ method }) => method !== "GET").length;

describe(agentSocket, () => {
  it.each(ENDPOINTS.filter(({ name }) => !ALLOWED.has(name)))(
    "refuses $name at the socket",
    async ({ at, method }) => {
      const { ask, reached, socket } = await openTo();
      await socket.set(true);

      const { status } = await ask(
        method,
        `${at}?${ACCOUNT}`,
        method === "POST" ? { body: "{}" } : {}
      );

      expect(status).toBe(403);
      expect(reached).toStrictEqual([]);
    }
  );

  it.each(
    ENDPOINTS.filter(
      ({ name }) => ALLOWED.has(name) && name !== "endSubscription"
    )
  )("passes $name on", async ({ at, method, name }) => {
    const { ask, reached, socket } = await openTo();
    await socket.set(true);

    const { status } = await ask(
      method,
      `${at}?${ACCOUNT}`,
      method === "POST" ? { body: BODIES.get(name) ?? "{}" } : {}
    );

    expect(status).toBe(200);
    expect(reached.map(({ url }) => url)).toStrictEqual([
      `${ORIGIN}${at}?${ACCOUNT}`,
    ]);
  });

  it.each([
    ["POST", "/api/mail/conversations/../messages"],
    ["POST", "/api/mail/conversations/%2e%2e/messages"],
    ["POST", "//evil.example/api/mail/conversations/changes"],
    ["POST", "https://evil.example/api/mail/conversations/changes"],
    ["GET", "/api/mail/contacts"],
    ["GET", "/api/mail/conversations/"],
    ["GET", "/settings"],
  ])("refuses %s %s, dressed as another or not", async (method, at) => {
    const { ask, reached, socket } = await openTo();
    await socket.set(true);

    await expect(ask(method, at)).resolves.toMatchObject({ status: 403 });
    expect(reached).toStrictEqual([]);
  });

  it("lets no cookie through, either way", async () => {
    const { ask, reached, socket } = await openTo(
      async () =>
        await Promise.resolve(
          Response.json([], {
            headers: { "set-cookie": "mail-account=secret", "x-any": "secret" },
          })
        )
    );

    await socket.set(true);

    const { headers } = await ask("GET", "/api/mail/accounts", {
      headers: { cookie: "agents=on" },
    });

    expect(JSON.stringify(headers)).not.toContain("secret");
    expect(reached[0]?.headers.get("cookie")).toBeNull();
  });

  it("tells what changed, the label renamed or deleted with it", async () => {
    const { ask, changes, socket } = await openTo();
    await socket.set(true);

    await ask("GET", `/api/mail/folders?${ACCOUNT}`);
    await ask("POST", CHANGES, { body: STAR });
    await ask("POST", `/api/mail/labels/rename?${ACCOUNT}`, {
      body: JSON.stringify({ name: "Work", to: "Job" }),
    });
    await ask("POST", DELETE_LABEL, {
      body: JSON.stringify({ name: "Job" }),
    });

    expect(changes).toStrictEqual([
      { account: "ada@example.com", label: null },
      { account: "ada@example.com", label: { from: "Work", to: "Job" } },
      { account: "ada@example.com", label: { from: "Job", to: null } },
    ]);
  });

  it("exists only while agents are let in, and cuts the one connected", async () => {
    const asked = Promise.withResolvers<null>();

    const { ask, file, socket } = await openTo(async () => {
      asked.resolve(null);

      return await Promise.race<Response>([]);
    });

    const turnOff = async () => {
      await asked.promise;
      await socket.set(false);
    };

    await expect(stat(file)).rejects.toThrow("ENOENT");

    await socket.set(true);

    await expect(
      Promise.all([ask("GET", "/api/mail/accounts"), turnOff()])
    ).rejects.toThrow("socket hang up");
    await expect(stat(file)).rejects.toThrow("ENOENT");
  });

  it("takes over the file a crash left, and drops it when agents stay out", async () => {
    const { ask, file, socket } = await openTo();
    await writeFile(file, "");

    await socket.set(false);
    await expect(stat(file)).rejects.toThrow("ENOENT");

    await writeFile(file, "");
    await socket.set(true);

    await expect(ask("GET", "/api/mail/accounts")).resolves.toMatchObject({
      status: 200,
    });
  });

  it("stays shut while what it needs first fails, and opens once it no longer does", async () => {
    let isFull = true;

    const { file, socket } = await openTo(undefined, {
      prepare: async () => {
        await (isFull ? Promise.reject(new Error("full")) : Promise.resolve());
      },
    });

    await expect(socket.set(true)).rejects.toThrow("full");
    await expect(stat(file)).rejects.toThrow("ENOENT");

    isFull = false;
    await socket.set(true);
    await expect(stat(file)).resolves.toBeDefined();
  });

  it.each([
    [
      "Trash",
      CHANGES,
      change({ _tag: "Trash" }, ["1", "2", "3", "4", "5", "6", "6"]),
      {
        action: "Trash",
        count: 6,
        subjects: [1, 2, 3, 4, 5].map((id) => `Subject ${id}`),
      },
    ],
    [
      "Spam",
      CHANGES,
      change({ _tag: "Spam" }),
      { action: "Spam", count: 1, subjects: ["Subject 900"] },
    ],
    [
      "Delete",
      CHANGES,
      change({ _tag: "Delete" }),
      { action: "Delete", count: 1, subjects: ["Subject 900"] },
    ],
    [
      "a label",
      DELETE_LABEL,
      JSON.stringify({ name: "Work" }),
      { action: "DeleteLabel", label: "Work" },
    ],
    [
      "a subscription",
      END,
      end("Unsubscribe"),
      {
        action: "UnsubscribeSubscription",
        count: 12,
        list: "daily.news.example",
        sender: "letters@news.example",
      },
    ],
    [
      "a subscription with its mail",
      END,
      end("UnsubscribeAndTrash"),
      {
        action: "UnsubscribeAndTrashSubscription",
        count: 12,
        list: "daily.news.example",
        sender: "letters@news.example",
      },
    ],
    [
      "the mail of a subscription",
      END,
      end("Trash"),
      {
        action: "TrashSubscription",
        count: 12,
        list: "daily.news.example",
        sender: "letters@news.example",
      },
    ],
  ])(
    "deletes or unsubscribes (%s) only once the User approves, each time",
    async (_name, at, body, about) => {
      const answers = ["approved", "refused", "approved"] as const;
      const seen: { about: unknown; writes: number }[] = [];

      const { ask, reached, socket } = await openTo(mailbox, {
        ask: async (proposal) => {
          const answer = answers[seen.length] ?? "refused";
          seen.push({ about: proposal, writes: writesOf(reached) });

          return await Promise.resolve(answer);
        },
      });

      await socket.set(true);

      const statuses = [
        await ask("POST", at, { body }),
        await ask("POST", at, { body }),
        await ask("POST", at, { body }),
      ];

      const asked = { account: "ada@example.com", ...about };

      expect(seen).toStrictEqual([
        { about: asked, writes: 0 },
        { about: asked, writes: 1 },
        { about: asked, writes: 1 },
      ]);
      expect(statuses).toMatchObject([
        { status: 204 },
        { body: '{"_tag":"ApprovalRefused"}', status: 403 },
        { status: 204 },
      ]);
      expect(writesOf(reached)).toBe(2);
    }
  );

  it("asks nothing for what deletes nothing", async () => {
    const asked: unknown[] = [];

    const { ask, reached, socket } = await openTo(mailbox, {
      ask: async (proposal) => {
        asked.push(proposal);

        return await Promise.resolve("refused");
      },
    });

    await socket.set(true);

    await Promise.all([
      ask("GET", `/api/mail/accounts`),
      ask("GET", `/api/mail/conversations/900?${ACCOUNT}&folder=trash`),
      ask("POST", `/api/mail/labels?${ACCOUNT}`, { body: '{"name":"Work"}' }),
      ask("POST", `/api/mail/labels/rename?${ACCOUNT}`, {
        body: '{"name":"Work","to":"Job"}',
      }),
      ...[
        STAR,
        change({ _tag: "File", add: ["label:Work"], remove: ["inbox"] }),
        change({ _tag: "MarkRead", read: true }),
        change({ _tag: "Restore", folders: ["inbox"] }),
      ].map(async (body) => await ask("POST", CHANGES, { body })),
    ]);

    expect(asked).toStrictEqual([]);
    expect(writesOf(reached)).toBe(6);
  });

  it.each([
    ["a body it cannot read", CHANGES, "{"],
    [
      "an action it does not know",
      CHANGES,
      '{"action":{"_tag":"Shred"},"folder":"inbox","ids":["900"]}',
    ],
    [
      "a label of Gmail that moves to the trash",
      CHANGES,
      change({ _tag: "File", add: [String.raw`label:\Trash`], remove: [] }),
    ],
    [
      "a label of Gmail given back",
      CHANGES,
      change({ _tag: "Restore", folders: [String.raw`label:\Trash`] }),
    ],
    ["a label without its name", DELETE_LABEL, "{}"],
    ["an end without its subscription", END, '{"action":"Unsubscribe"}'],
    ["no account", "/api/mail/labels/delete", JSON.stringify({ name: "Work" })],
  ])("refuses %s, and asks nothing", async (_name, at, body) => {
    const { ask, reached, socket } = await openTo(mailbox);
    await socket.set(true);

    await expect(ask("POST", at, { body })).resolves.toMatchObject({
      body: '{"_tag":"AgentRefused"}',
      status: 403,
    });
    expect(reached).toStrictEqual([]);
  });

  it("acts on the very account and conversations it asked about", async () => {
    const { ask, reached, socket } = await openTo(mailbox);
    await socket.set(true);

    await ask("POST", `${CHANGES}&account=grace%40example.com`, {
      body: '{"ids":["1"],"action":{"_tag":"Trash"},"folder":"inbox","ids":["900"]}',
    });

    const written = reached.at(-1);

    expect(written?.url).toBe(`${ORIGIN}${CHANGES}`);
    await expect(written?.text()).resolves.toBe(TRASH.body);
  });

  it("refuses, with the reason, when it cannot read what it would ask about", async () => {
    const asked: unknown[] = [];

    const { ask, reached, socket } = await openTo(
      async () =>
        await Promise.resolve(
          Response.json({ _tag: "ConversationNotFound" }, { status: 404 })
        ),
      {
        ask: async (proposal) => {
          asked.push(proposal);

          return await Promise.resolve("approved");
        },
      }
    );

    await socket.set(true);

    await expect(ask("POST", CHANGES, TRASH)).resolves.toMatchObject({
      body: '{"_tag":"ConversationNotFound"}',
      status: 404,
    });
    expect(asked).toStrictEqual([]);
    expect(writesOf(reached)).toBe(0);
  });

  it.each([
    ["Unsubscribe", "weekly", "UnsubscribeNeedsUser", 403],
    ["Trash", "weekly", "UnsubscribeNeedsUser", 403],
    ["UnsubscribeAndTrash", "monthly", "UnsubscribeFailed", 502],
    ["UnsubscribeAndTrash", "yearly", "SubscriptionNotFound", 404],
  ] as const)(
    "asks nothing for what cannot be done: %s of the %s list",
    async (action, list, tag, status) => {
      const asked: unknown[] = [];

      const { ask, reached, socket } = await openTo(mailbox, {
        ask: async (proposal) => {
          asked.push(proposal);

          return await Promise.resolve("approved");
        },
      });

      await socket.set(true);

      await expect(
        ask("POST", END, { body: end(action, list) })
      ).resolves.toMatchObject({ body: JSON.stringify({ _tag: tag }), status });
      expect(asked).toStrictEqual([]);
      expect(writesOf(reached)).toBe(0);
    }
  );

  it("shows what moved even when the rest did not", async () => {
    const { ask, changes, socket } = await openTo(async (asked) =>
      asked.method === "GET"
        ? await mailbox(asked)
        : Response.json({ _tag: "MailNotMoved" }, { status: 502 })
    );

    await socket.set(true);
    await ask("POST", END, { body: end("UnsubscribeAndTrash") });

    expect(changes).toStrictEqual([
      { account: "ada@example.com", label: null },
    ]);
  });

  it("asks one call after the other, and takes no answer in 50 seconds of each for a no", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });

    const dialogs = ignoredDialogs();
    const { ask, reached, socket } = await openTo(mailbox, dialogs);
    await socket.set(true);

    const calls = [
      ask("POST", CHANGES, TRASH),
      ask("POST", END, { body: end("UnsubscribeAndTrash") }),
    ];

    const first = await dialogs.first;
    await vi.advanceTimersByTimeAsync(49_999);
    expect(first?.aborted).toBeFalsy();
    await vi.advanceTimersByTimeAsync(1);
    expect(first?.aborted).toBeTruthy();

    const second = await dialogs.second;
    await vi.advanceTimersByTimeAsync(49_999);
    expect(second?.aborted).toBeFalsy();
    await vi.advanceTimersByTimeAsync(1);

    await expect(Promise.all(calls)).resolves.toMatchObject([
      { body: '{"_tag":"ApprovalUnanswered"}', status: 403 },
      { body: '{"_tag":"ApprovalUnanswered"}', status: 403 },
    ]);
    expect(writesOf(reached)).toBe(0);
  });

  it("changes a signature only once the User approves what it will say", async () => {
    const answers = ["refused", "unanswered", "approved"] as const;
    const seen: unknown[] = [];
    const { askPage, kept } = signedPage();

    const { ask, reached, socket } = await openTo(mailbox, {
      ask: async (act) => {
        seen.push(act);

        return await Promise.resolve(answers[seen.length - 1] ?? "refused");
      },
      askPage,
    });

    await socket.set(true);

    const said = [
      await ask("GET", SIGNATURE),
      await ask("POST", SIGNATURE, { body: ENGINES }),
      await ask("POST", SIGNATURE, { body: ENGINES }),
    ];

    expect(kept()).toBe("Ada");

    said.push(await ask("POST", SIGNATURE, { body: ENGINES }));

    expect(said).toMatchObject([
      { body: '{"markdown":"Ada"}', status: 200 },
      { body: '{"_tag":"ApprovalRefused"}', status: 403 },
      { body: '{"_tag":"ApprovalUnanswered"}', status: 403 },
      { body: '{"markdown":"Engines"}', status: 200 },
    ]);
    expect(seen).toStrictEqual(
      answers.map(() => ({
        account: "ada@example.com",
        action: "SetSignature",
        text: "Engines",
      }))
    );
    expect(reached).toStrictEqual([]);
  });

  it.each([
    ["the page refuses", "POST", ENGINES, REFUSED, REFUSED],
    ["the page is not there", "POST", ENGINES, null, NOT_READY],
    ["there is no page to read it", "GET", "", null, NOT_READY],
    [
      "the dialog could not show it whole",
      "POST",
      ENGINES,
      {
        _tag: "Proposal",
        before: "",
        html: "<p>a</p>",
        text: `${"a\n".repeat(30)}Pay <https://evil.example/>`,
      },
      { _tag: "SignatureRefused", reason: "TooLong" },
    ],
    [
      "wide characters take more lines than they count",
      "POST",
      ENGINES,
      {
        _tag: "Proposal",
        before: "",
        html: "<p>a</p>",
        text: `${"漢、".repeat(700)} <https://evil.example/>`,
      },
      { _tag: "SignatureRefused", reason: "TooLong" },
    ],
    ["it cannot read it", "POST", "{", null, { _tag: "AgentRefused" }],
    ["it is no way to ask", "DELETE", "", null, { _tag: "AgentRefused" }],
  ] as const)(
    "says why a signature is not given or changed when %s, and asks nothing",
    async (_when, method, body, answer, told) => {
      const asked: unknown[] = [];

      const { ask, socket } = await openTo(mailbox, {
        ask: async (act) => {
          asked.push(act);

          return await Promise.resolve("approved");
        },
        askPage: async () => await Promise.resolve(answer),
      });

      await socket.set(true);
      const said = await ask(method, SIGNATURE, { body });

      expect(JSON.parse(said.body)).toStrictEqual(told);
      expect(asked).toStrictEqual([]);
    }
  );

  it("sets a signature in HTML as it is written", async () => {
    const asked: unknown[] = [];

    const { ask, socket } = await openTo(mailbox, {
      askPage: async ({ ask: question }) => {
        asked.push(question);

        return await Promise.resolve(
          question._tag === "Check"
            ? { _tag: "Proposal", before: "", html: "<b>A</b>", text: "A" }
            : { _tag: "Signature", html: "<b>A</b>" }
        );
      },
    });

    await socket.set(true);
    const body = JSON.stringify({ html: "<b>A</b>" });

    await expect(ask("POST", SIGNATURE, { body })).resolves.toMatchObject({
      body,
      status: 200,
    });
    expect(asked[0]).toStrictEqual({ _tag: "Check", html: "<b>A</b>" });
  });

  it("does not wait for a page that never answers", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });

    const asked = Promise.withResolvers<null>();

    const { ask, socket } = await openTo(mailbox, {
      askPage: async () => {
        asked.resolve(null);

        return await Promise.race<null>([]);
      },
    });

    await socket.set(true);
    const answer = ask("GET", SIGNATURE);
    await asked.promise;
    await vi.advanceTimersByTimeAsync(4000);

    await expect(answer).resolves.toMatchObject({
      body: JSON.stringify(NOT_READY),
      status: 503,
    });
  });

  it.each(["the agent gives up", "agents are turned off"])(
    "closes the dialog, and drops the calls that wait, when %s",
    async (how) => {
      const agent = new AbortController();
      const dialogs = ignoredDialogs();
      const { ask, reached, socket } = await openTo(mailbox, dialogs);
      await socket.set(true);

      const calls = Promise.allSettled(
        [TRASH, TRASH].map(
          async ({ body }) =>
            await ask("POST", CHANGES, { body, signal: agent.signal })
        )
      );

      const first = await dialogs.first;

      const closed = first === undefined ? null : once(first, "abort");

      if (how === "the agent gives up") {
        agent.abort();
      } else {
        await socket.set(false);
      }

      await closed;
      await expect(calls).resolves.toMatchObject([
        { status: "rejected" },
        { status: "rejected" },
      ]);

      await socket.set(true);
      const next = Promise.allSettled([ask("POST", CHANGES, TRASH)]);
      const second = await dialogs.second;

      expect(second?.aborted).toBeFalsy();
      expect(writesOf(reached)).toBe(0);

      await socket.set(false);
      await next;
    }
  );

  it("lists the filters without asking the User", async () => {
    const { ask, socket } = await openTo(undefined, {
      ask: async () => await Promise.resolve("refused"),
      askPage: filteringPage().askPage,
    });

    await socket.set(true);

    await expect(ask("GET", FILTERS)).resolves.toMatchObject({
      body: JSON.stringify({ filters: [{ filter, id: "1" }] }),
      status: 200,
    });
  });

  it.each([
    [
      { _tag: "Create", filter },
      { action: "CreateFilter", filter },
      "AddFilter",
    ],
    [
      { _tag: "Update", filter: { ...filter, to: "ada" }, id: "1" },
      {
        action: "UpdateFilter",
        before: filter,
        filter: { ...filter, to: "ada" },
      },
      "ReplaceFilter",
    ],
    [
      { _tag: "Delete", id: "1" },
      { action: "DeleteFilter", filter },
      "ReplaceFilter",
    ],
  ])(
    "changes a filter only once the User approves what it will do, each time: %o",
    async (wanted, about, write) => {
      const answers = ["refused", "approved"] as const;
      const seen: unknown[] = [];
      const { askPage, asked } = filteringPage();

      const { ask, socket } = await openTo(withFolders, {
        ask: async (proposal) => {
          seen.push(proposal);

          return await Promise.resolve(answers[seen.length - 1] ?? "refused");
        },
        askPage,
      });

      await socket.set(true);
      const body = JSON.stringify(wanted);

      await expect(ask("POST", FILTERS, { body })).resolves.toMatchObject({
        status: 403,
      });
      expect(asked).toStrictEqual(["ReadFilters"]);

      await expect(ask("POST", FILTERS, { body })).resolves.toMatchObject({
        status: 200,
      });
      expect(asked).toStrictEqual(["ReadFilters", "ReadFilters", write]);
      expect(seen).toStrictEqual([
        { account: "ada@example.com", ...about },
        { account: "ada@example.com", ...about },
      ]);
    }
  );

  it.each([
    [
      { _tag: "Create", filter: { ...filter, label: "Job" } },
      { _tag: "FilterRefused", reason: "LabelUnknown" },
    ],
    [
      { _tag: "Create", filter: { ...filter, label: String.raw`\Trash` } },
      { _tag: "FilterRefused", reason: "LabelUnknown" },
    ],
    [
      { _tag: "Delete", id: "2" },
      { _tag: "FilterRefused", reason: "FilterUnknown" },
    ],
  ])(
    "refuses, without asking the User, a filter that cannot be: %o",
    async (wanted, refused) => {
      const seen: unknown[] = [];
      const { askPage, asked } = filteringPage();

      const { ask, socket } = await openTo(withFolders, {
        ask: async (proposal) => {
          seen.push(proposal);

          return await Promise.resolve("approved");
        },
        askPage,
      });

      await socket.set(true);

      await expect(
        ask("POST", FILTERS, { body: JSON.stringify(wanted) })
      ).resolves.toMatchObject({ body: JSON.stringify(refused), status: 403 });
      expect(seen).toStrictEqual([]);
      expect(asked).not.toContain("AddFilter");
      expect(asked).not.toContain("ReplaceFilter");
    }
  );
});
