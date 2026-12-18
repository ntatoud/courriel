import { Effect, Predicate, Redacted } from "effect";
import { constVoid } from "effect/Function";
import { ImapFlow } from "imapflow";
import type { ListResponse } from "imapflow";

import type { MailCredentials } from "@courriel/contracts/mail/credentials";
import {
  FolderNotFound,
  MailCredentialsRefused,
  MailUnreachable,
} from "@courriel/contracts/mail/errors";
import type { FolderRole } from "@courriel/contracts/mail/folder";

/** The app password as Gmail takes it, without the spaces it is shown with. */
export const passwordOf = ({ appPassword }: MailCredentials) =>
  Redacted.value(appPassword).replaceAll(/\s/gu, "");

const failed = (cause: unknown) =>
  Effect.logWarning("IMAP failed", cause).pipe(
    Effect.andThen(Effect.fail(MailUnreachable.make({})))
  );

/** Runs a command of the IMAP client; whatever makes it fail, Gmail is out of reach. */
export const attempt = <Answer>(command: () => Promise<Answer>) =>
  Effect.tryPromise(command).pipe(Effect.catch(({ cause }) => failed(cause)));

const ABOUT_PASSWORD = /AUTHENTICATIONFAILED|invalid credentials|password/iu;

// WARNING: the IMAP client calls any refused login an authentication failure, also when Gmail is only too busy for it.
const isPasswordRefused = (cause: unknown) => {
  if (!Predicate.hasProperty(cause, "authenticationFailed")) {
    return false;
  }

  const code = Predicate.hasProperty(cause, "serverResponseCode")
    ? cause.serverResponseCode
    : "";

  const text = Predicate.hasProperty(cause, "response") ? cause.response : "";

  return ABOUT_PASSWORD.test(`${String(code)} ${String(text)}`);
};

const logIn = (client: ImapFlow) =>
  Effect.tryPromise(async () => {
    await client.connect();
  }).pipe(
    Effect.catch(
      Effect.fnUntraced(function* refuse({ cause }) {
        if (isPasswordRefused(cause)) {
          return yield* Effect.fail(MailCredentialsRefused.make({}));
        }

        return yield* failed(cause);
      })
    )
  );

const SPECIAL_USES = new Map<string, FolderRole>([
  [String.raw`\All`, "all"],
  [String.raw`\Drafts`, "drafts"],
  [String.raw`\Flagged`, "starred"],
  [String.raw`\Inbox`, "inbox"],
  [String.raw`\Junk`, "spam"],
  [String.raw`\Sent`, "sent"],
  [String.raw`\Trash`, "trash"],
]);

/** Which of Gmail's own folders a mailbox is: Gmail names them in the account's language, so their role finds them. */
export const roleOf = ({ flags, specialUse = "" }: ListResponse) =>
  flags.has(String.raw`\Important`)
    ? "important"
    : (SPECIAL_USES.get(specialUse) ?? null);

export interface Connection {
  readonly client: ImapFlow;
  readonly paths: Readonly<Partial<Record<FolderRole, string>>>;
  /** The start of the text of the messages already read, by the id Gmail gives each: a message never changes. */
  readonly snippets: Map<string, string>;
  /** The bodies of the messages already read whole, as `snippets`: the newest last. */
  readonly bodies: Map<string, Body>;
}

export interface Body {
  readonly attachments: readonly {
    readonly name: string;
    readonly part: string;
    readonly size: number;
    readonly type: string;
  }[];
  readonly html: string | null;
  readonly text: string | null;
}

export const openAccount = Effect.fn("openAccount")(function* openAccount(
  server: { host: string; port: number; secure: boolean },
  credentials: MailCredentials
) {
  const client = yield* Effect.acquireRelease(
    Effect.sync(
      () =>
        new ImapFlow({
          ...server,
          auth: {
            pass: passwordOf(credentials),
            user: credentials.email,
          },
          disableAutoIdle: true,
          logger: false,
        })
    ),
    (opened) =>
      Effect.sync(() => {
        opened.close();
      })
  );

  // WARNING: without a listener, a connection Gmail drops throws out of the process.
  client.on("error", constVoid);

  yield* logIn(client);

  const mailboxes = yield* attempt(async () => await client.list());

  const paths = Object.fromEntries(
    mailboxes.flatMap((mailbox) => {
      const role = roleOf(mailbox);

      return role === null ? [] : [[role, mailbox.path]];
    })
  );

  return {
    bodies: new Map(),
    client,
    paths,
    snippets: new Map(),
  } satisfies Connection;
});

/** Runs `use` with the mailbox at `path` selected, after the uses of the connection before it. */
export const withMailbox = <Answer>(
  client: ImapFlow,
  path: string,
  use: () => Promise<Answer>
) =>
  Effect.acquireUseRelease(
    Effect.tryPromise(async () => await client.getMailboxLock(path)).pipe(
      Effect.catch(
        Effect.fnUntraced(function* refuse({ cause }) {
          // WARNING: a label may be gone since the last listing: taken for a failure, it would drop the connection.
          if (Predicate.hasProperty(cause, "serverResponseCode")) {
            return yield* Effect.fail(FolderNotFound.make({}));
          }

          return yield* failed(cause);
        })
      )
    ),
    () => attempt(use),
    (lock) =>
      Effect.sync(() => {
        lock.release();
      })
  );

/** WARNING: the IMAP client answers `false`, and throws nothing, when the server refuses a command. */
export const done = <Answer>(answer: Answer | false | undefined) => {
  if (answer === false || answer === undefined) {
    throw new Error("The IMAP server refused a command");
  }

  return answer;
};
