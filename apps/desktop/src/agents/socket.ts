import { once } from "node:events";
import { chmod, mkdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { text } from "node:stream/consumers";

import { agentAddress } from "#/agents/address.ts";
import type { agentGate } from "#/agents/gate.ts";

const OWNER_ONLY = 0o700;

const HTTP_SERVER_ERROR = 500;

const isPipe = process.platform === "win32";

const listen = async (
  directory: string,
  gate: ReturnType<typeof agentGate>
) => {
  const server = createServer((incoming, outgoing) => {
    const gone = new AbortController();

    outgoing.once("close", () => {
      if (!outgoing.writableFinished) {
        gone.abort();
      }
    });

    const reply = async () => {
      const response = await gate({
        body: await text(incoming),
        method: incoming.method ?? "",
        path: incoming.url ?? "",
        signal: gone.signal,
      });

      const content = Buffer.from(await response.arrayBuffer());

      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(content);
    };

    reply().catch(() => {
      outgoing.statusCode = HTTP_SERVER_ERROR;
      outgoing.end();
    });
  });

  server.listen(agentAddress(directory));
  await once(server, "listening");

  return server;
};

/**
 * The way in for the agents of this computer, in a `directory` only the User opens. `set` opens and closes it, one
 * call after the other; closing cuts the agents connected. It opens only once `prepare` is done.
 */
export const agentSocket = (
  directory: string,
  gate: ReturnType<typeof agentGate>,
  prepare: () => Promise<void> = async () => {
    await Promise.resolve();
  }
) => {
  let server: Server | null = null;
  let last: Promise<void> = Promise.resolve();

  const close = async () => {
    if (server !== null) {
      const closed = once(server, "close");
      server.close();
      server.closeAllConnections();
      await closed;
      server = null;
    }

    // WARNING: the file of a socket outlives a crash, and would keep the next one from listening.
    if (!isPipe) {
      await rm(agentAddress(directory), { force: true });
    }
  };

  const open = async () => {
    if (server !== null) {
      return;
    }

    await prepare();
    await close();
    await mkdir(directory, { recursive: true });
    await chmod(directory, OWNER_ONLY);
    server = await listen(directory, gate);
  };

  return {
    set: async (isOn: boolean) => {
      const turn = last.then(isOn ? open : close);

      last = turn.catch(() => {
        server = null;
      });
      await turn;
    },
  };
};
