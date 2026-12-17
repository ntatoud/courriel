import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { request } from "node:http";
import type { IncomingMessage } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";

import { describe, expect, it, onTestFinished } from "vite-plus/test";

import type { AgentChange } from "@courriel/contracts/agents";
import { Api } from "@courriel/contracts/api";

import { agentGate } from "#/agents/gate.ts";
import { agentSocket } from "#/agents/socket.ts";

const ORIGIN = "https://courriel.localhost";

const ACCOUNT = "account=ada%40example.com";

const openTo = async (
  answer: (request: Request) => Promise<Response> = async () =>
    await Promise.resolve(Response.json([])),
  prepare?: () => Promise<void>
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
    }: { body?: string; headers?: Readonly<Record<string, string>> } = {}
  ) => {
    const outgoing = request({
      headers: { ...headers },
      method,
      path: at,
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
  "folders",
  "renameLabel",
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

const requestOf = (method: string) => (method === "POST" ? { body: "{}" } : {});

describe(agentSocket, () => {
  it.each(ENDPOINTS.filter(({ name }) => !ALLOWED.has(name)))(
    "refuses $name at the socket",
    async ({ at, method }) => {
      const { ask, reached, socket } = await openTo();
      await socket.set(true);

      const { status } = await ask(
        method,
        `${at}?${ACCOUNT}`,
        requestOf(method)
      );

      expect(status).toBe(403);
      expect(reached).toStrictEqual([]);
    }
  );

  it.each(ENDPOINTS.filter(({ name }) => ALLOWED.has(name)))(
    "passes $name on",
    async ({ at, method }) => {
      const { ask, reached, socket } = await openTo();
      await socket.set(true);

      const { status } = await ask(
        method,
        `${at}?${ACCOUNT}`,
        requestOf(method)
      );

      expect(status).toBe(200);
      expect(reached.map(({ url }) => url)).toStrictEqual([
        `${ORIGIN}${at}?${ACCOUNT}`,
      ]);
    }
  );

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
    await ask("POST", `/api/mail/conversations/changes?${ACCOUNT}`);
    await ask("POST", `/api/mail/labels/rename?${ACCOUNT}`, {
      body: JSON.stringify({ name: "Work", to: "Job" }),
    });
    await ask("POST", `/api/mail/labels/delete?${ACCOUNT}`, {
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
      await socket.set(true);
      await socket.set(false);
    };

    await expect(stat(file)).rejects.toThrow("ENOENT");

    await socket.set(true);

    await expect(
      Promise.all([ask("GET", "/api/mail/accounts"), turnOff()])
    ).rejects.toThrow("socket hang up");
    await expect(stat(file)).rejects.toThrow("ENOENT");
  });

  it("ends as last set, whatever is set before it is done", async () => {
    const { ask, file, socket } = await openTo();

    await Promise.all([true, false, true].map(socket.set));
    await expect(ask("GET", "/api/mail/accounts")).resolves.toMatchObject({
      status: 200,
    });

    await Promise.all([false, true, true, false].map(socket.set));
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

    const { file, socket } = await openTo(undefined, async () => {
      await (isFull ? Promise.reject(new Error("full")) : Promise.resolve());
    });

    await expect(socket.set(true)).rejects.toThrow("full");
    await expect(stat(file)).rejects.toThrow("ENOENT");

    isFull = false;
    await socket.set(true);
    await expect(stat(file)).resolves.toBeDefined();
  });
});
