import { once } from "node:events";
import { createServer } from "node:net";
import type { Socket } from "node:net";

import parse from "imapflow/lib/handler/imap-parser";

import { imapCommands } from "#/test/gmail/commands.ts";
import type { Session } from "#/test/gmail/commands.ts";
import type { MailStore } from "#/test/gmail/store.ts";

const CRLF = "\r\n";
const LITERAL = /\{(?<size>\d+)\}$/u;

const commandReader = ({
  askLiteral,
  onCommand,
}: {
  readonly askLiteral: () => void;
  readonly onCommand: (line: string, literals: Buffer[]) => void;
}) => {
  let pending = Buffer.alloc(0);
  let line = "";
  let literals: Buffer[] = [];
  let wanted = 0;

  const readLine = (end: number) => {
    const read = pending.subarray(0, end).toString("utf-8");
    const size = LITERAL.exec(read)?.groups?.size;

    pending = pending.subarray(end + CRLF.length);

    if (size === undefined) {
      onCommand(`${line}${read}`, literals);
      line = "";
      literals = [];
    } else {
      line += `${read}${CRLF}`;
      wanted = Number(size);
      askLiteral();
    }
  };

  return (chunk: Buffer) => {
    pending = Buffer.concat([pending, chunk]);

    while (pending.length >= wanted) {
      if (wanted > 0) {
        literals.push(pending.subarray(0, wanted));
        pending = pending.subarray(wanted);
        wanted = 0;
      }

      const end = pending.indexOf(CRLF);

      if (end === -1) {
        break;
      }

      readLine(end);
    }
  };
};

/** `port` 0 takes a free one. */
export const startImapServer = async (
  store: MailStore,
  {
    logIn,
    port = 0,
  }: {
    readonly logIn: (user: string, password: string) => boolean;
    readonly port?: number;
  }
) => {
  const commands = imapCommands(store, { logIn });
  const sockets = new Set<Socket>();

  const serve = (socket: Socket) => {
    const session: Session = {
      selected: "",
      send: (line) => {
        socket.write(`${line}${CRLF}`);
      },
    };

    const run = async (line: string, literals: Buffer[]) => {
      const {
        attributes = [],
        command = "",
        tag,
      } = await parse(line, { literals });

      const byUid = command.startsWith("UID ");
      const name = command.replace(/^UID /u, "").toUpperCase();

      const answer =
        commands.get(name)?.({ args: attributes, byUid, session }) ??
        "BAD unknown command";

      session.send(`${tag} ${answer}`);
    };

    socket.on(
      "data",
      commandReader({
        askLiteral: () => {
          session.send("+ go ahead");
        },
        onCommand: (line, literals) => {
          void run(line, literals);
        },
      })
    );

    session.send("* OK ready");
  };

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
    throw new TypeError("The IMAP server has no port");
  }

  return {
    stop: () => {
      for (const socket of sockets) {
        socket.destroy();
      }

      server.close();
    },
    url: `imap://127.0.0.1:${address.port}`,
  };
};
