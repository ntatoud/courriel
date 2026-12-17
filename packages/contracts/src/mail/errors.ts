import { Schema } from "effect";

export const MailNotConnected = Schema.TaggedStruct("MailNotConnected", {});

export const MailCredentialsRefused = Schema.TaggedStruct(
  "MailCredentialsRefused",
  {}
);

export const MailUnreachable = Schema.TaggedStruct("MailUnreachable", {});

export const FolderNotFound = Schema.TaggedStruct("FolderNotFound", {});

export const ConversationNotFound = Schema.TaggedStruct(
  "ConversationNotFound",
  {}
);

export const AttachmentNotFound = Schema.TaggedStruct("AttachmentNotFound", {});

/** Gmail refused the name of a label: one has it already, or it is one Gmail keeps for itself. */
export const LabelRefused = Schema.TaggedStruct("LabelRefused", {});

/** Gmail refused to send: an address it does not know how to reach, a message too heavy, or too many sent today. */
export const MessageRefused = Schema.TaggedStruct("MessageRefused", {});
