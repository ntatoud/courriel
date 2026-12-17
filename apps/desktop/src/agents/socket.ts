import { once } from "node:events";
import { chmod, mkdir, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { text } from "node:stream/consumers";

import { Effect, Exit, Scope, SynchronizedRef } from "effect";

import { agentAddress } from "#/agents/address.ts";
import type { agentGate } from "#/agents/gate.ts";

const OWNER_ONLY = 0o700;

const HTTP_SERVER_ERROR = 500;

const isPipe = process.platform === "win32";

const serve = (gate: ReturnType<typeof agentGate>) =>
  createServer((incoming, outgoing) => {
    const reply = async () => {
      const response = await gate({
        body: await text(incoming),
        method: incoming.method ?? "",
        path: incoming.url ?? "",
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

const cut = (server: Server) =>
  Effect.promise(async () => {
    const closed = once(server, "close");
    server.close();
    server.closeAllConnections();
    await closed;
  });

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
  const opened = SynchronizedRef.makeUnsafe<Scope.Closeable | null>(null);

  // WARNING: the file of a socket outlives a crash, and would keep the next one from listening.
  const dropFile = Effect.tryPromise(async () => {
    if (!isPipe) {
      await rm(agentAddress(directory), { force: true });
    }
  });

  const makeDirectory = Effect.tryPromise(async () => {
    await mkdir(directory, { recursive: true });
    await chmod(directory, OWNER_ONLY);
  });

  const listen = Effect.acquireRelease(
    Effect.tryPromise(async () => {
      const server = serve(gate).listen(agentAddress(directory));
      await once(server, "listening");

      return server;
    }),
    cut
  );

  const open = Effect.gen(function* openSocket() {
    yield* Effect.tryPromise(prepare);
    yield* dropFile;
    yield* makeDirectory;

    const scope = yield* Scope.make();
    yield* listen.pipe(Scope.provide(scope));

    return scope;
  });

  const turnOn = SynchronizedRef.updateEffect(opened, (scope) =>
    scope === null ? open : Effect.succeed(scope)
  );

  const turnOff = SynchronizedRef.modifyEffect(
    opened,
    Effect.fnUntraced(function* closeSocket(scope) {
      if (scope !== null) {
        yield* Scope.close(scope, Exit.void);
      }

      // WARNING: the socket is shut even when its file stays: a failure here must not keep the closed scope.
      return [yield* Effect.exit(dropFile), null] as const;
    })
  ).pipe(Effect.flatten);

  return {
    set: async (isOn: boolean) => {
      await Effect.runPromise(
        (isOn ? turnOn : turnOff).pipe(
          Effect.catch(({ cause }) => Effect.die(cause))
        )
      );
    },
  };
};
