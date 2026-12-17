import { Schema } from "effect";

const Folders = Schema.Array(Schema.String);

export const MAX_CONVERSATIONS = 500;

/**
 * An action on the conversations `ids`, as seen from `folder`. `File` out of `inbox` is how Gmail archives. Like
 * Gmail, `MarkRead` unread and `Star` touch only the newest message, their opposite every one; a draft is passed over
 * for a message, as it goes once sent, saved again or deleted. `Restore` takes conversations out of Spam or Trash,
 * into `folders`; `Delete` is for good, and refused outside those two. With `messages`, it touches those of the
 * conversations and no other, so that its opposite takes it back exactly.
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
