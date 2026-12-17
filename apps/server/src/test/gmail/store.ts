import { constVoid } from "effect/Function";

import { readEntity } from "#/test/gmail/mime.ts";
import type { Entity } from "#/test/gmail/mime.ts";

type Place = "all" | "spam" | "trash";

/** A message as a test gives it: `labels` as Gmail names them (`\Inbox`, `Work`), `flags` as IMAP does (`\Seen`). */
export interface Seed {
  /** What Gmail sorts it into (`promotions`), without one `primary`. */
  readonly category?: string | undefined;
  readonly date: string;
  readonly flags?: readonly string[];
  readonly labels?: readonly string[];
  readonly place?: Place;
  readonly source: string;
  /** Without one, the message joins the conversation it answers, or starts its own. */
  readonly thread?: string;
}

export type Categories = "ignored" | "refused" | "sorted";

/** What makes an account answer unlike the others: a header its search knows nothing of, what happens at each fetch, and how many moves it refuses before it makes one. */
export interface Quirks {
  readonly blindTo?: string;
  readonly onFetch?: () => void;
  readonly refusedMoves?: number;
}

export interface Stored {
  readonly category: string;
  readonly date: Date;
  readonly entity: Entity;
  readonly flags: Set<string>;
  readonly id: number;
  readonly labels: Set<string>;
  place: Place;
  readonly source: string;
  readonly thread: string;
  uid: number;
}

const DRAFT = String.raw`\Draft`;
const FLAGGED = String.raw`\Flagged`;

interface Mailbox {
  readonly holds: (message: Stored) => boolean;
  readonly role: string | null;
}

const labelled = (label: string) => (message: Stored) =>
  message.place === "all" && message.labels.has(label);

const SYSTEM = new Map<string, Mailbox>([
  ["INBOX", { holds: labelled(String.raw`\Inbox`), role: null }],
  ["[Gmail]/Brouillons", { holds: labelled(DRAFT), role: String.raw`\Drafts` }],
  [
    "[Gmail]/Corbeille",
    { holds: ({ place }) => place === "trash", role: String.raw`\Trash` },
  ],
  [
    "[Gmail]/Important",
    {
      holds: labelled(String.raw`\Important`),
      role: String.raw`\Important`,
    },
  ],
  [
    "[Gmail]/Messages envoy&AOk-s",
    { holds: labelled(String.raw`\Sent`), role: String.raw`\Sent` },
  ],
  [
    "[Gmail]/Spam",
    { holds: ({ place }) => place === "spam", role: String.raw`\Junk` },
  ],
  [
    "[Gmail]/Suivis",
    {
      holds: ({ flags, place }) => place === "all" && flags.has(FLAGGED),
      role: FLAGGED,
    },
  ],
  [
    "[Gmail]/Tous les messages",
    { holds: ({ place }) => place === "all", role: String.raw`\All` },
  ],
]);

const PLACES = new Map<string, Place>([
  ["[Gmail]/Corbeille", "trash"],
  ["[Gmail]/Spam", "spam"],
]);

const FIRST_THREAD = 10_000;

const UIDS_PER_MAILBOX = 1000;

const headerHolds =
  (name: string) =>
  ({ entity }: Stored, value: string) =>
    (entity.headers.get(name) ?? "").toLowerCase().includes(value);

const OPERATORS = new Map<string, (message: Stored, value: string) => boolean>([
  ["category", ({ category }, value) => category === value],
  ["from", headerHolds("from")],
  ["has", ({ source }) => source.includes("filename=")],
  [
    "is",
    ({ flags }, value) =>
      value === "unread" ? !flags.has(String.raw`\Seen`) : flags.has(FLAGGED),
  ],
  ["subject", headerHolds("subject")],
  ["to", headerHolds("to")],
]);

const ungrouped = (query: string) =>
  query.replaceAll(
    /(?<operator>\w+:)\((?<words>[^)]*)\)/gu,
    (_, operator: string, words: string) =>
      words
        .split(" ")
        .map((word) => `${operator}${word}`)
        .join(" ")
  );

const matches = (message: Stored, term: string): boolean => {
  if (term.startsWith("-")) {
    return !matches(message, term.slice(1));
  }

  const wanted = term.toLowerCase();
  const [name = "", value] = wanted.split(":");
  const operator = value === undefined ? undefined : OPERATORS.get(name);

  return operator === undefined
    ? message.source.toLowerCase().includes(wanted)
    : operator(message, value ?? "");
};

/**
 * The mail of one account, filed as Gmail files it: a message is in the mailbox of each of its labels, under a uid of
 * that mailbox alone, so a uid read in one and used in another finds nothing.
 */
export const mailStore = (
  seeds: readonly Seed[],
  initialLabels: readonly string[],
  {
    blindTo,
    categories = "sorted",
    hidden = [],
    onFetch = constVoid,
    refusedMoves = 0,
  }: Quirks & {
    readonly categories?: Categories | undefined;
    readonly hidden?: readonly string[] | undefined;
  } = {}
) => {
  let movesToRefuse = refusedMoves;
  const labels = new Set(initialLabels);
  let lastId = 0;

  const nextId = () => {
    lastId += 1;

    return lastId;
  };

  const messages: Stored[] = [];

  const threadOf = ({ headers }: Entity) => {
    const answered = new Set((headers.get("references") ?? "").split(" "));

    return messages.find(({ entity }) =>
      answered.has(entity.headers.get("message-id") ?? "none")
    )?.thread;
  };

  const add = ({
    category = "primary",
    date,
    flags = [],
    labels: own = [],
    place = "all",
    source,
    thread,
  }: Seed) => {
    const id = nextId();
    const entity = readEntity(source);

    messages.push({
      category,
      date: new Date(date),
      entity,
      flags: new Set(flags),
      id,
      labels: new Set(own),
      place,
      source,
      thread: thread ?? threadOf(entity) ?? String(FIRST_THREAD + id),
      uid: id,
    });

    return id;
  };

  for (const seed of seeds) {
    add(seed);
  }

  const paths = () =>
    [...SYSTEM.keys(), ...labels].filter((path) => !hidden.includes(path));

  const addLabel = (name: string) =>
    !paths().includes(name) && labels.add(name).has(name);

  const removeLabel = (name: string) => {
    for (const message of messages) {
      message.labels.delete(name);
    }

    return labels.delete(name);
  };

  const renameLabel = (name: string, to: string) => {
    const under = [...labels].filter(
      (label) => label === name || label.startsWith(`${name}/`)
    );

    if (paths().includes(to) || under.length === 0) {
      return false;
    }

    for (const label of under) {
      const next = `${to}${label.slice(name.length)}`;
      labels.delete(label);
      labels.add(next);

      for (const message of messages) {
        if (message.labels.delete(label)) {
          message.labels.add(next);
        }
      }
    }

    return true;
  };

  return {
    add,
    addLabel,
    isBlindTo: (header: string) => header.toLowerCase() === blindTo,
    list: () =>
      paths().map((path) => ({ path, role: SYSTEM.get(path)?.role ?? null })),
    messagesIn: (path: string) => {
      const index = paths().indexOf(path);
      const holds = SYSTEM.get(path)?.holds ?? labelled(path);

      return index === -1
        ? undefined
        : messages
            .filter((message) => holds(message))
            .toSorted((one, other) => one.uid - other.uid)
            .map((message) => ({
              message,
              uid: message.uid + index * UIDS_PER_MAILBOX,
            }));
    },
    move: (message: Stored, path: string) => {
      message.place = PLACES.get(path) ?? "all";
      message.uid = nextId();

      if (message.place !== "all") {
        message.labels.clear();
      } else if (path === "INBOX") {
        message.labels.add(String.raw`\Inbox`);
      }
    },
    onFetch,
    refuses: (query: string) =>
      categories === "refused" && query.includes("category:"),
    refusesMove: () => {
      movesToRefuse -= 1;

      return movesToRefuse >= 0;
    },
    remove: (message: Stored) => {
      messages.splice(messages.indexOf(message), 1);
    },
    removeLabel,
    renameLabel,
    search: (message: Stored, query: string) =>
      ungrouped(query)
        .split(" ")
        .filter(
          (term) =>
            term !== "" &&
            !(categories === "ignored" && term.includes("category:"))
        )
        .every((term) => matches(message, term)),
  };
};

export type MailStore = ReturnType<typeof mailStore>;

export type LogIn = (
  user: string,
  password: string
) => {
  readonly refusal?: string | undefined;
  readonly store: MailStore | null;
};
