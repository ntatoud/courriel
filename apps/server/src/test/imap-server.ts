import { once } from "node:events";
import { createServer } from "node:net";
import type { Socket } from "node:net";
import { createInterface } from "node:readline";

import { afterAll } from "vite-plus/test";

interface StoredMessage {
  readonly from: { readonly address: string; readonly name: string };
  readonly seen: boolean;
  readonly source: string;
  readonly subject: string;
  readonly uid: number;
}

interface Session {
  readonly send: (line: string) => void;
  selected: string;
}

const DONE = "OK done";

const LIST = [
  String.raw`* LIST (\HasNoChildren) "/" "INBOX"`,
  String.raw`* LIST (\All \HasNoChildren) "/" "[Gmail]/Tous les messages"`,
];

const DATE = "Mon, 30 Nov 2026 15:04:00 +0000";
const INTERNAL_DATE = "30-Nov-2026 15:04:00 +0000";

const envelopeOf = ({ from, subject }: StoredMessage) => {
  const [mailbox = "", host = ""] = from.address.split("@");

  return `("${DATE}" "${subject}" (("${from.name}" NIL "${mailbox}" "${host}")) NIL NIL NIL NIL NIL NIL NIL)`;
};

const fetchedOf = (
  message: StoredMessage,
  seq: number,
  withSource: boolean
) => {
  const items = [
    `UID ${message.uid}`,
    message.seen ? String.raw`FLAGS (\Seen)` : "FLAGS ()",
    `INTERNALDATE "${INTERNAL_DATE}"`,
    `ENVELOPE ${envelopeOf(message)}`,
  ];

  if (withSource) {
    items.push(
      `BODY[] {${Buffer.byteLength(message.source)}}\r\n${message.source}`
    );
  }

  return `* ${seq} FETCH (${items.join(" ")})`;
};

/**
 * An IMAP server on this machine, stopped after the file's tests, that plays Gmail: one account, whose `messages`
 * (oldest first) are in the mailbox of every message, its inbox staying empty. `logins` counts the accepted ones.
 */
export const imapServer = async ({
  email,
  messages,
  password,
}: {
  readonly email: string;
  readonly messages: readonly StoredMessage[];
  readonly password: string;
}) => {
  const sockets = new Set<Socket>();
  const stats = { logins: 0 };

  const stored = (session: Session) =>
    session.selected.includes("Tous les messages") ? messages : [];

  const fetch = (session: Session, args: string, byUid: boolean) => {
    const [range = ""] = args.split(" ");
    const [first = 0, last = first] = range.split(":").map(Number);
    const withSource = args.includes("BODY.PEEK[]");

    for (const [index, message] of stored(session).entries()) {
      const id = byUid ? message.uid : index + 1;

      if (id >= first && id <= last) {
        session.send(fetchedOf(message, index + 1, withSource));
      }
    }
  };

  const commands = new Map<
    string,
    (session: Session, args: string, byUid: boolean) => string
  >([
    [
      "CAPABILITY",
      ({ send }) => {
        send("* CAPABILITY IMAP4rev1 SPECIAL-USE");

        return DONE;
      },
    ],
    [
      "EXAMINE",
      (session, args) => {
        session.selected = args;
        session.send(`* ${stored(session).length} EXISTS`);
        session.send("* OK [UIDVALIDITY 1] UIDs valid");
        session.send(String.raw`* FLAGS (\Seen)`);

        return "OK [READ-ONLY] done";
      },
    ],
    [
      "FETCH",
      (session, args, byUid) => {
        fetch(session, args, byUid);

        return DONE;
      },
    ],
    [
      "LIST",
      ({ send }) => {
        for (const line of LIST) {
          send(line);
        }

        return DONE;
      },
    ],
    [
      "LOGIN",
      (_session, args) => {
        if (args.replaceAll('"', "") !== `${email} ${password}`) {
          return "NO [AUTHENTICATIONFAILED] Invalid credentials (Failure)";
        }

        stats.logins += 1;

        return DONE;
      },
    ],
    ["NOOP", () => DONE],
  ]);

  const server = createServer((socket) => {
    sockets.add(socket);

    const session: Session = {
      selected: "",
      send: (line) => {
        socket.write(`${line}\r\n`);
      },
    };

    session.send("* OK ready");
    createInterface({ input: socket }).on("line", (line) => {
      const [tag = "", name = "", ...rest] = line.split(" ");
      const isUid = name.toUpperCase() === "UID";
      const command = (isUid ? (rest.shift() ?? "") : name).toUpperCase();
      const run = commands.get(command);

      const answer =
        run === undefined
          ? "BAD unknown command"
          : run(session, rest.join(" "), isUid);

      session.send(`${tag} ${answer}`);
    });
  }).listen(0, "127.0.0.1");

  await once(server, "listening");
  afterAll(() => {
    for (const socket of sockets) {
      socket.destroy();
    }

    server.close();
  });

  const address = server.address();

  if (!(address instanceof Object)) {
    throw new TypeError("The IMAP server has no port");
  }

  return { stats, url: `imap://127.0.0.1:${address.port}` };
};
