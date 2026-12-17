import { Schema } from "effect";

const Folders = Schema.Array(Schema.String);

export const MAX_CONVERSATIONS = 500;

/**
 * An action on the conversations `ids`, as seen from `folder`. `File` out of `inbox` archives. `MarkRead` unread
 * touches only the newest message received, `Star` the newest but a draft, their opposite every one. `Restore` takes out of Spam or Trash, into
 * `folders`; `Delete` is for good, and refused outside those two. `messages` limits it to those, for an exact undo.
 */
export const ConversationChange = Schema.Struct({
  action: Schema.Union([
    Schema.TaggedStruct("File", { add: Folders, remove: Folders }),
    Schema.TaggedStruct("MarkRead", { read: Schema.Boolean }),
    Schema.TaggedStruct("Star", { starred: Schema.Boolean }),
    Schema.TaggedStruct("Trash", {}),
    Schema.TaggedStruct("Spam", {}),
    Schema.TaggedStruct("Restore", { folders: Folders }),
    Schema.TaggedStruct("Delete", {}),
  ]),
  folder: Schema.String,
  ids: Schema.Array(Schema.String).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MAX_CONVERSATIONS)
  ),
  messages: Schema.optionalKey(Schema.Array(Schema.String)),
});
