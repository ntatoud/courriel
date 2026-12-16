import { Schema } from "effect";

export const MailNotConnected = Schema.TaggedStruct("MailNotConnected", {});

export const MailCredentialsRefused = Schema.TaggedStruct(
  "MailCredentialsRefused",
  {}
);

export const MailUnreachable = Schema.TaggedStruct("MailUnreachable", {});

export const MessageNotFound = Schema.TaggedStruct("MessageNotFound", {});

export const FolderNotFound = Schema.TaggedStruct("FolderNotFound", {});

export const ConversationNotFound = Schema.TaggedStruct(
  "ConversationNotFound",
  {}
);

export const AttachmentNotFound = Schema.TaggedStruct("AttachmentNotFound", {});
