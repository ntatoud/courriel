import { Schema } from "effect";

/** The folders Gmail gives every account; it names their mailboxes in the account's language. */
export const FOLDER_ROLES = [
  "inbox",
  "starred",
  "important",
  "sent",
  "drafts",
  "all",
  "spam",
  "trash",
] as const;

export type FolderRole = (typeof FOLDER_ROLES)[number];

const LABEL_PREFIX = "label:";

/** The id of the folder of a label of the User: apart from the roles, whatever the label's name. */
export const labelFolder = (name: string) => `${LABEL_PREFIX}${name}`;

export const labelOf = (id: string) =>
  id.startsWith(LABEL_PREFIX) ? id.slice(LABEL_PREFIX.length) : null;

/** One of Gmail's own folders, its id being its role, or a label of the User, whose `name` is its full path (`Work/Invoices`). */
export class Folder extends Schema.Class<
  Folder,
  { readonly brand: unique symbol }
>("Folder")({
  id: Schema.String,
  name: Schema.String,
  role: Schema.NullOr(Schema.Literals(FOLDER_ROLES)),
  total: Schema.Int,
  unread: Schema.Int,
}) {}
