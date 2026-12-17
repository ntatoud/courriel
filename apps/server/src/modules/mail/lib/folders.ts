import { Array as Arr, Effect, Struct } from "effect";

import { categoryOf } from "@courriel/contracts/mail/category";
import type { Category } from "@courriel/contracts/mail/category";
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
import { countUnread } from "#/modules/mail/lib/placement.ts";
import { survey } from "#/modules/mail/lib/scan.ts";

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

/** Gmail's folders, then the labels; the unread messages of the inbox are those of the conversations it lists with `grouped` set apart. */
export const listFolders = Effect.fn("listFolders")(function* listFolders(
  connection: Connection,
  grouped: readonly Category[] = []
) {
  const { client } = connection;
  const folders = yield* readFolders(connection);

  if (grouped.length === 0) {
    return folders;
  }

  const unread = yield* pathOf(connection, "inbox").pipe(
    Effect.flatMap((path) =>
      withMailbox(client, path, async () => {
        const surveyed = await survey(client, { folder: "inbox", grouped });
        const unreadIn = await countUnread(client, surveyed);

        return unreadIn(null);
      })
    ),
    Effect.catchTag("FolderNotFound", () => Effect.succeed(null))
  );

  return unread === null
    ? folders
    : folders.map((folder) =>
        folder.role === "inbox"
          ? Folder.make(Struct.assign(folder, { unread }))
          : folder
      );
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
