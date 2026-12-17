import { request } from "node:http";
import type { IncomingMessage } from "node:http";
import { chdir } from "node:process";
import { buffer } from "node:stream/consumers";

import { agentAddress } from "#/agents/address.ts";

const HTTP_NO_CONTENT = 204;

const ask = async (directory: string, asked: Request) => {
  const { pathname, search } = new URL(asked.url);
  const body = Buffer.from(await asked.arrayBuffer());

  // WARNING: the path of a socket has a limit its folder may exceed; from inside the folder, its name is enough.
  if (process.platform !== "win32") {
    chdir(directory);
  }

  const outgoing = request({
    agent: false,
    headers: { "content-length": body.length },
    method: asked.method,
    path: pathname + search,
    signal: asked.signal,
    socketPath: agentAddress(directory),
  });

  const answered = Promise.withResolvers<IncomingMessage>();
  outgoing.once("response", answered.resolve);
  outgoing.once("error", answered.reject);

  outgoing.end(body);

  const incoming = await answered.promise;
  const { headers, statusCode: status = 0 } = incoming;
  const content = await buffer(incoming);

  return new Response(status === HTTP_NO_CONTENT ? null : content, {
    headers: { "content-type": headers["content-type"] ?? "" },
    status,
  });
};

/** `fetch`, over the socket the app listens to agents on in `directory`. It fails when the app is closed or lets no agent in. */
export const socketFetch =
  (directory: string) => async (input: RequestInfo | URL, init?: RequestInit) =>
    await ask(directory, new Request(input, init));
