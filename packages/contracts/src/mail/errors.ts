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

/** The desktop app lets no agent do this, whatever the User says. Only an agent is ever told so. */
export const AgentRefused = Schema.TaggedStruct("AgentRefused", {});

/** The sender only takes an unsubscribe on a page of its own, which the User alone can fill. Only an agent is ever told so. */
export const UnsubscribeNeedsUser = Schema.TaggedStruct(
  "UnsubscribeNeedsUser",
  {}
);

/** The User refused, in the desktop app, what an agent asked to delete, to unsubscribe from or to sign with. Only an agent is ever told so. */
export const ApprovalRefused = Schema.TaggedStruct("ApprovalRefused", {});

/** Nobody answered the desktop app, which asked whether an agent may do it. Only an agent is ever told so. */
export const ApprovalUnanswered = Schema.TaggedStruct("ApprovalUnanswered", {});

/** The sender did not take the request to unsubscribe, or its message offers no way to send one. */
export const UnsubscribeFailed = Schema.TaggedStruct("UnsubscribeFailed", {});

/** No message of the account outside Spam and Trash belongs to the subscription. */
export const SubscriptionNotFound = Schema.TaggedStruct(
  "SubscriptionNotFound",
  {}
);

/** Some messages of a subscription did not move to the trash. The unsubscribing asked for with it is done: only the `Trash` is to ask for again. */
export const MailNotMoved = Schema.TaggedStruct("MailNotMoved", {});
