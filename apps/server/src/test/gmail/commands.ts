import type { ImapResponse } from "imapflow/lib/handler/types";

import {
  envelopeOf,
  headerFieldsOf,
  partAt,
  structureOf,
} from "#/test/gmail/mime.ts";
import type { LogIn, MailStore, Stored } from "#/test/gmail/store.ts";

type Token = NonNullable<ImapResponse["attributes"]>[number];

interface Entry {
  readonly message: Stored;
  readonly uid: number;
}

export interface Session {
  readonly send: (line: string) => void;
  selected: string;
  /** The mail of the account logged in, empty until then. */
  store: MailStore;
}

interface Call {
  readonly args: readonly Token[];
  readonly byUid: boolean;
  readonly session: Session;
}

const DONE = "OK done";

const valueOf = (token: Token | undefined) =>
  token === undefined || Array.isArray(token) || token === null
    ? ""
    : String(token.value ?? "");

const listOf = (token: Token | undefined) =>
  Array.isArray(token) ? token : [];

const isIn = (set: string, id: number) =>
  set.split(",").some((range) => {
    const [first = 0, last = first] = range
      .split(":")
      .map((bound) =>
        bound === "*" ? Number.POSITIVE_INFINITY : Number(bound)
      );

    return id >= first && id <= last;
  });

const literal = (name: string, content: string) =>
  `${name} {${Buffer.byteLength(content)}}\r\n${content}`;

const partialOf = (
  key: string,
  content: string,
  [start, length = 0]: readonly number[] = []
) =>
  start === undefined
    ? literal(`BODY[${key}]`, content)
    : literal(`BODY[${key}]<${start}>`, content.slice(start, start + length));

const bodyOf = ({ entity, source }: Stored, token: Token) => {
  if (Array.isArray(token) || token === null) {
    return "";
  }

  const [section, fields] = token.section ?? [];
  const key = valueOf(section);

  if (key === "") {
    return literal("BODY[]", source);
  }

  if (key === "HEADER.FIELDS") {
    const names = listOf(fields).map(valueOf);

    return literal(
      `BODY[HEADER.FIELDS (${names.join(" ")})]`,
      `${headerFieldsOf(source, names)}\r\n`
    );
  }

  return partialOf(key, partAt(entity, key)?.body ?? "", token.partial);
};

const quoteLabel = (label: string) =>
  label.startsWith("\\") ? label : JSON.stringify(label);

const internalDate = (date: Date) => {
  const [, day, month, year, time] = date.toUTCString().split(" ");

  return `${day}-${month}-${year} ${time} +0000`;
};

const labelsShown = ({ labels }: Stored, selected: string) =>
  [...labels].filter(
    (label) => selected !== "INBOX" || label !== String.raw`\Inbox`
  );

const itemOf = ({ message, uid }: Entry, token: Token, selected: string) => {
  switch (valueOf(token)) {
    case "UID": {
      return `UID ${uid}`;
    }

    case "FLAGS": {
      return `FLAGS (${[...message.flags].join(" ")})`;
    }

    case "INTERNALDATE": {
      return `INTERNALDATE "${internalDate(message.date)}"`;
    }

    case "ENVELOPE": {
      return `ENVELOPE ${envelopeOf(message.entity)}`;
    }

    case "BODYSTRUCTURE": {
      return `BODYSTRUCTURE ${structureOf(message.entity)}`;
    }

    case "X-GM-MSGID": {
      return `X-GM-MSGID ${message.id}`;
    }

    case "X-GM-THRID": {
      return `X-GM-THRID ${message.thread}`;
    }

    case "X-GM-LABELS": {
      return `X-GM-LABELS (${labelsShown(message, selected).map(quoteLabel).join(" ")})`;
    }

    default: {
      return bodyOf(message, token);
    }
  }
};

type Matches = (entry: Entry) => boolean;

const headerHas = (
  { entity }: Stored,
  name: string,
  wanted: Token | undefined
) =>
  entity.headers
    .get(name.toLowerCase())
    ?.toLowerCase()
    .includes(valueOf(wanted).toLowerCase()) ?? false;

const VALUE_KEYS = new Map<
  string,
  (store: MailStore, value: Token | undefined) => Matches
>([
  [
    "FROM",
    (_, value) =>
      ({ message }) =>
        headerHas(message, "from", value),
  ],
  [
    "SINCE",
    (_, value) => {
      const day = new Date(`${valueOf(value)} UTC`);

      return ({ message }) => message.date >= day;
    },
  ],
  [
    "UID",
    (_, value) =>
      ({ uid }) =>
        isIn(valueOf(value), uid),
  ],
  [
    "X-GM-RAW",
    (store, value) =>
      ({ message }) =>
        store.search(message, valueOf(value)),
  ],
  [
    "X-GM-THRID",
    (_, value) =>
      ({ message }) =>
        message.thread === valueOf(value),
  ],
]);

const readKey = (
  store: MailStore,
  [name, ...rest]: readonly Token[]
): readonly [Matches, readonly Token[]] => {
  if (Array.isArray(name)) {
    return [readSearch(store, name), rest];
  }

  const [value, ...after] = rest;

  const keyed = VALUE_KEYS.get(valueOf(name));

  if (keyed !== undefined) {
    return [keyed(store, value), after];
  }

  switch (valueOf(name)) {
    case "HEADER": {
      const [wanted, ...left] = after;

      return [
        ({ message }) =>
          !store.isBlindTo(valueOf(value)) &&
          headerHas(message, valueOf(value), wanted),
        left,
      ];
    }

    case "OR": {
      const [one, others] = readKey(store, rest);
      const [other, left] = readKey(store, others);

      return [(entry) => one(entry) || other(entry), left];
    }

    case "UNSEEN": {
      return [({ message }) => !message.flags.has(String.raw`\Seen`), rest];
    }

    default: {
      return [() => true, rest];
    }
  }
};

const readSearch = (store: MailStore, tokens: readonly Token[]): Matches => {
  if (tokens.length === 0) {
    return () => true;
  }

  const [matches, rest] = readKey(store, tokens);
  const others = readSearch(store, rest);

  return (entry) => matches(entry) && others(entry);
};

const expunge = (
  session: Session,
  gone: readonly { readonly seq: number }[]
) => {
  for (const { seq } of gone.toReversed()) {
    session.send(`* ${seq} EXPUNGE`);
  }
};

const entries = ({ selected, store }: Session) =>
  store.messagesIn(selected) ?? [];

const chosen = ({ args: [range], byUid, session }: Call) =>
  entries(session).flatMap((entry, index) =>
    isIn(valueOf(range), byUid ? entry.uid : index + 1)
      ? [{ ...entry, seq: index + 1 }]
      : []
  );

const announce = (session: Session) => {
  session.send(`* ${entries(session).length} EXISTS`);
};

const select = ({ args: [path], session }: Call) => {
  if (session.store.messagesIn(valueOf(path)) === undefined) {
    return "NO [NONEXISTENT] Unknown Mailbox";
  }

  session.selected = valueOf(path);
  announce(session);
  session.send("* OK [UIDVALIDITY 1] UIDs valid");
  session.send(
    String.raw`* OK [PERMANENTFLAGS (\Answered \Flagged \Draft \Deleted \Seen \*)] Limited`
  );

  return "OK [READ-WRITE] done";
};

export const imapCommands = (logIn: LogIn) =>
  new Map<string, (call: Call) => string>([
    [
      "APPEND",
      ({ args, session }) => {
        const [, flags] = args;

        session.store.add({
          date: new Date().toISOString(),
          flags: listOf(flags).map(valueOf),
          labels: [String.raw`\Draft`],
          source: valueOf(args.at(-1)),
        });

        return DONE;
      },
    ],
    [
      "CAPABILITY",
      ({ session }) => {
        session.send(
          "* CAPABILITY IMAP4rev1 SPECIAL-USE LIST-STATUS UIDPLUS MOVE X-GM-EXT-1"
        );

        return DONE;
      },
    ],
    ["CLOSE", () => DONE],
    [
      "CREATE",
      ({ args: [path], session }) =>
        session.store.addLabel(valueOf(path))
          ? DONE
          : "NO [ALREADYEXISTS] Duplicate",
    ],
    [
      "DELETE",
      ({ args: [path], session }) =>
        session.store.removeLabel(valueOf(path))
          ? DONE
          : "NO [CANNOT] Not a label",
    ],
    ["EXAMINE", select],
    [
      "EXPUNGE",
      (call) => {
        const gone = chosen(call).filter(({ message }) =>
          message.flags.has(String.raw`\Deleted`)
        );

        for (const { message } of gone) {
          call.session.store.remove(message);
        }

        expunge(call.session, gone);

        return DONE;
      },
    ],
    [
      "FETCH",
      (call) => {
        const [, items] = call.args;
        call.session.store.onFetch();

        for (const entry of chosen(call)) {
          call.session.send(
            `* ${entry.seq} FETCH (${listOf(items)
              .map((item) => itemOf(entry, item, call.session.selected))
              .join(" ")})`
          );
        }

        return DONE;
      },
    ],
    [
      "LIST",
      ({ args, session }) => {
        if (valueOf(args[1]) === "") {
          session.send(String.raw`* LIST (\Noselect) "/" ""`);

          return DONE;
        }

        session.send(String.raw`* LIST (\HasChildren \Noselect) "/" "[Gmail]"`);

        for (const { path, role } of session.store.list()) {
          session.send(
            `* LIST (${["\\HasNoChildren", ...(role === null ? [] : [role])].join(" ")}) "/" ${JSON.stringify(path)}`
          );

          if (args.length > 2) {
            const messages = session.store.messagesIn(path) ?? [];

            const unseen = messages.filter(
              ({ message }) => !message.flags.has(String.raw`\Seen`)
            );

            session.send(
              `* STATUS ${JSON.stringify(path)} (MESSAGES ${messages.length} UNSEEN ${unseen.length})`
            );
          }
        }

        return DONE;
      },
    ],
    [
      "LOGIN",
      ({ args: [user, password], session }) => {
        const { refusal, store } = logIn(valueOf(user), valueOf(password));

        if (refusal !== undefined) {
          return refusal;
        }

        if (store === null) {
          return "NO [AUTHENTICATIONFAILED] Invalid credentials (Failure)";
        }

        session.store = store;

        return DONE;
      },
    ],
    ["LSUB", () => DONE],
    [
      "MOVE",
      (call) => {
        const [, path] = call.args;

        if (call.session.store.refusesMove()) {
          return "NO [LIMIT] Try again later";
        }

        const moved = chosen(call);

        for (const { message } of moved) {
          call.session.store.move(message, valueOf(path));
        }

        expunge(call.session, moved);

        return DONE;
      },
    ],
    [
      "NOOP",
      ({ session }) => {
        announce(session);

        return DONE;
      },
    ],
    [
      "SEARCH",
      (call) => {
        if (call.args.some((arg) => call.session.store.refuses(valueOf(arg)))) {
          return "NO [CANNOT] Invalid search";
        }

        const matches = readSearch(call.session.store, call.args);

        const found = entries(call.session).flatMap((entry, index) =>
          matches(entry) ? [call.byUid ? entry.uid : index + 1] : []
        );

        call.session.send(["* SEARCH", ...found].join(" "));

        return DONE;
      },
    ],
    [
      "RENAME",
      ({ args: [path, to], session }) =>
        session.store.renameLabel(valueOf(path), valueOf(to))
          ? DONE
          : "NO [ALREADYEXISTS] Duplicate",
    ],
    ["SELECT", select],
    [
      "STORE",
      (call) => {
        const [, operation, values] = call.args;
        const adds = valueOf(operation).startsWith("+");
        const isLabels = valueOf(operation).endsWith("X-GM-LABELS");

        for (const { message } of chosen(call)) {
          const marks = isLabels ? message.labels : message.flags;

          for (const value of listOf(values).map(valueOf)) {
            if (adds) {
              marks.add(value);
            } else {
              marks.delete(value);
            }
          }
        }

        return DONE;
      },
    ],
  ]);
