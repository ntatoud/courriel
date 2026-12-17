import { once } from "node:events";
import { createServer } from "node:net";
import type { Socket } from "node:net";

/** A server of this machine alone; `port` 0 takes a free one. */
export const startTcpServer = async (
  port: number,
  serve: (socket: Socket) => void
) => {
  const sockets = new Set<Socket>();

  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {
      socket.destroy();
    });
    serve(socket);
  }).listen(port, "127.0.0.1");

  await once(server, "listening");

  const address = server.address();

  if (!(address instanceof Object)) {
    throw new TypeError("The server has no port");
  }

  return {
    host: `127.0.0.1:${address.port}`,
    stop: () => {
      for (const socket of sockets) {
        socket.destroy();
      }

      server.close();
    },
  };
};
