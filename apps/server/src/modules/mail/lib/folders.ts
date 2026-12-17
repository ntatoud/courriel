import { Array as Arr, Effect, Struct } from "effect";
import type { ImapFlow } from "imapflow";

import { categoryOf } from "@courriel/contracts/mail/category";
import { FolderNotFound } from "@courriel/contracts/mail/errors";
import {
  Folder,
  FOLDER_ROLES,
  folderOrder,
  labelFolder,
  labelOf,
} from "@courriel/contracts/mail/folder";
import type { FolderRole } from "@courriel/contracts/mail/folder";

import { attempt, roleOf, withMailbox } from "#/modules/mail/lib/connection.ts";
import type { Connection } from "#/modules/mail/lib/connection.ts";
import {
  countUnreadByLabel,
  countUnreadHere,
} from "#/modules/mail/lib/unread.ts";

const isRole = (id: string): id is FolderRole =>
  FOLDER_ROLES.some((role) => role === id);

const readFolders = ({ client }: Connection) =>
  attempt(async () => {
    const mailboxes = await client.list({
      statusQuery: { messages: true, unseen: true },
    });

    const folders = mailboxes.flatMap((mailbox) => {
      const role = roleOf(mailbox);

      return mailbox.flags.has(String.raw`\Noselect`)
        ? []
        : [
            Folder.make({
              id: role ?? labelFolder(mailbox.path),
              name: mailbox.path,
              role,
              total: mailbox.status?.messages ?? 0,
              unread: mailbox.status?.unseen ?? 0,
            }),
          ];
    });

    return Arr.sort(folders, folderOrder);
  });

/** The mailbox of a folder. An account may hide one from IMAP: its messages are then out of reach. */
export const pathOf = Effect.fnUntraced(function* pathOf(
  { paths }: Connection,
  folder: string
) {
  const role = categoryOf(folder) === null ? folder : "inbox";
  const path = isRole(role) ? paths[role] : labelOf(role);

  return path ?? (yield* Effect.fail(FolderNotFound.make({})));
});

const MOST_LABELS_OPENED = 25;

const isUncounted = ({ role, unread }: Folder) =>
  role === "inbox"
    ? unread > 0
    : unread > 1 && (role === null || role === "spam");

const countByLabel = Effect.fnUntraced(
  function* countByLabel(connection: Connection) {
    const { client } = connection;

    return yield* withMailbox(
      client,
      yield* pathOf(connection, "all"),
      async () => await countUnreadByLabel(client)
    );
  },
  Effect.catchTag("FolderNotFound", () => Effect.succeed(null))
);

const countIn = (client: ImapFlow, { name, role, unread }: Folder) =>
  withMailbox(
    client,
    name,
    async () => await countUnreadHere(client, { isInbox: role === "inbox" })
  ).pipe(Effect.catchTag("FolderNotFound", () => Effect.succeed(unread)));

/**
 * Gmail's folders, then the labels. The unread of the inbox, of Spam and of a label are conversations: `STATUS` counts
 * messages, so it only tells which of them to open. Without All Mail each label is opened in turn: past
 * `MOST_LABELS_OPENED` they keep the count of `STATUS`, or the folders would time out.
 */
export const listFolders = Effect.fn("listFolders")(function* listFolders(
  connection: Connection
) {
  const folders = yield* readFolders(connection);

  const uncounted = folders.filter(isUncounted);
  const labels = uncounted.filter(({ role }) => role === null);
  const byLabel = labels.length > 0 ? yield* countByLabel(connection) : null;

  const left = new Set(
    byLabel === null ? labels.slice(MOST_LABELS_OPENED) : []
  );

  const counted: Folder[] = [];

  for (const folder of folders) {
    const ofLabel = folder.role === null ? byLabel : null;

    const count =
      ofLabel === null
        ? countIn(connection.client, folder)
        : Effect.succeed(ofLabel.get(folder.name) ?? 0);

    counted.push(
      isUncounted(folder) && !left.has(folder)
        ? Folder.make(Struct.assign(folder, { unread: yield* count }))
        : folder
    );
  }

  return counted;
});

/**
 * The mailbox that holds whole conversations seen from a folder: the one of every message, which leaves out Spam and
 * Trash, each whole on its own. An account that hides it from IMAP falls back to its inbox.
 */
export const wholePathOf = (connection: Connection, folder: string) =>
  folder === "spam" || folder === "trash"
    ? pathOf(connection, folder)
    : pathOf(connection, "all").pipe(
        Effect.catch(() => pathOf(connection, "inbox"))
      );

const LABEL_ROLES = new Map<string, FolderRole>([
  [String.raw`\Draft`, "drafts"],
  [String.raw`\Important`, "important"],
  [String.raw`\Inbox`, "inbox"],
  [String.raw`\Sent`, "sent"],
  [String.raw`\Starred`, "starred"],
]);

const ROLE_LABELS = new Map([
  ["important", String.raw`\Important`],
  ["inbox", String.raw`\Inbox`],
]);

export const foldersOf = (labels: Iterable<string>) => [
  ...new Set(
    [...labels].map((label) => LABEL_ROLES.get(label) ?? labelFolder(label))
  ),
];

/** The labels that put a message in folders, without those of the folders Gmail fills itself (Sent, Drafts). */
export const labelsOf = (folders: readonly string[]) =>
  folders.flatMap((folder) => labelOf(folder) ?? ROLE_LABELS.get(folder) ?? []);
