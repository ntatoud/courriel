import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";

import { CATEGORIES } from "#/mail/category.ts";
import { ConversationChange } from "#/mail/conversation-change.ts";
import { ConversationList } from "#/mail/conversation-list.ts";
import { Conversation } from "#/mail/conversation.ts";
import { Correspondent } from "#/mail/correspondent.ts";
import { MailCredentials } from "#/mail/credentials.ts";
import { EmailAddress } from "#/mail/email-address.ts";
import {
  AgentRefused,
  ApprovalRefused,
  ApprovalUnanswered,
  AttachmentNotFound,
  ConversationNotFound,
  FolderNotFound,
  LabelRefused,
  MailCredentialsRefused,
  MailNotConnected,
  MailNotMoved,
  MailUnreachable,
  MessageRefused,
  SubscriptionNotFound,
  UnsubscribeFailed,
  UnsubscribeNeedsUser,
} from "#/mail/errors.ts";
import { Folder } from "#/mail/folder.ts";
import { LabelName } from "#/mail/label-name.ts";
import { FilterProgress, FilterRun } from "#/mail/mail-filter.ts";
import { OutgoingMessage } from "#/mail/outgoing-message.ts";
import { SubscriptionEnd } from "#/mail/subscription-end.ts";
import { SubscriptionList } from "#/mail/subscription-list.ts";

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const CONFLICT = 409;
const UNPROCESSABLE = 422;
const BAD_GATEWAY = 502;

const refused = MailCredentialsRefused.pipe(HttpApiSchema.status(FORBIDDEN));
const unreachable = MailUnreachable.pipe(HttpApiSchema.status(BAD_GATEWAY));

const notConnected = MailNotConnected.pipe(HttpApiSchema.status(UNAUTHORIZED));

const notUnsubscribed = UnsubscribeFailed.pipe(
  HttpApiSchema.status(BAD_GATEWAY)
);

export const readErrors = [notConnected, refused, unreachable] as const;

const folderErrors = [
  ...readErrors,
  FolderNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
] as const;

const attachmentErrors = [
  ...folderErrors,
  AttachmentNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
] as const;

const labelErrors = [
  ...folderErrors,
  LabelRefused.pipe(HttpApiSchema.status(CONFLICT)),
] as const;

export const agentErrors = [
  AgentRefused.pipe(HttpApiSchema.status(FORBIDDEN)),
  ApprovalRefused.pipe(HttpApiSchema.status(FORBIDDEN)),
  ApprovalUnanswered.pipe(HttpApiSchema.status(FORBIDDEN)),
] as const;

const conversationErrors = [
  ...folderErrors,
  ConversationNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
] as const;

const PositiveFromString = Schema.FiniteFromString.check(
  Schema.isInt(),
  Schema.isGreaterThan(0)
);

const ofAccount = { account: EmailAddress };

const listing = {
  ...ofAccount,
  folder: Schema.String,
  grouped: Schema.optionalKey(Schema.Array(Schema.Literals(CATEGORIES))),
  search: Schema.optionalKey(Schema.String),
};

export class MailApi extends HttpApiGroup.make("mail")
  .add(
    HttpApiEndpoint.get("accounts", "/accounts", {
      success: Schema.Array(Schema.Struct({ email: Schema.String })),
    }).annotateMerge(
      OpenApi.annotations({
        description: "The connected Gmail accounts, the first connected first.",
      })
    ),
    HttpApiEndpoint.post("connect", "/accounts", {
      error: [refused, unreachable],
      payload: MailCredentials,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Checks the credentials with Gmail, then keeps them in an HttpOnly cookie of the account, in place of those it had: the server stores nothing.",
      })
    ),
    HttpApiEndpoint.delete("disconnect", "/accounts", {
      query: ofAccount,
    }).annotateMerge(
      OpenApi.annotations({ description: "Forgets an account." })
    ),
    HttpApiEndpoint.get("folders", "/folders", {
      error: readErrors,
      query: ofAccount,
      success: Schema.Array(Folder),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Gmail's own folders, then the labels of the User, each with its `total` of messages. `unread` counts conversations in the inbox (those of Gmail's Primary tab alone), in Spam and in a label, and messages in the other folders.",
      })
    ),
    HttpApiEndpoint.post("createLabel", "/labels", {
      error: labelErrors,
      payload: Schema.Struct({ name: LabelName }),
      query: ofAccount,
    }).annotateMerge(OpenApi.annotations({ description: "Adds a label." })),
    HttpApiEndpoint.post("renameLabel", "/labels/rename", {
      error: labelErrors,
      payload: Schema.Struct({ name: Schema.String, to: LabelName }),
      query: ofAccount,
    }).annotateMerge(
      OpenApi.annotations({
        description: "Renames a label, and those under it with it.",
      })
    ),
    HttpApiEndpoint.post("deleteLabel", "/labels/delete", {
      error: [...labelErrors, ...agentErrors],
      payload: Schema.Struct({ name: Schema.String }),
      query: ofAccount,
    }).annotateMerge(
      OpenApi.annotations({
        description: "Removes a label; its messages stay in the account.",
      })
    ),
    HttpApiEndpoint.post("runFilters", "/filters/run", {
      error: folderErrors,
      payload: FilterRun,
      query: ofAccount,
      success: Schema.Struct({ filed: Schema.Int, progress: FilterProgress }),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Files what came to the inbox since the last run, and says how many messages. The server keeps no filter: the next run takes the `progress` this one answers.",
      })
    ),
    HttpApiEndpoint.get("conversations", "/conversations", {
      error: folderErrors,
      query: {
        ...listing,
        background: Schema.optionalKey(Schema.Literal("true")),
        before: Schema.optionalKey(PositiveFromString),
      },
      success: ConversationList,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Conversations of a folder, the newest first. `search` takes what Gmail's own search box takes (`from:ada is:unread`), `before` the `next` of the page before. In the `background`, it reads over one connection to Gmail, slower: an account has few. A conversation of the inbox whose newest message Gmail sorted in a `grouped` category is left out, and listed by the folder `category:<name>`.",
      })
    ),
    HttpApiEndpoint.get("conversationIds", "/conversation-ids", {
      error: folderErrors,
      query: {
        ...listing,
        withoutUnread: Schema.optionalKey(Schema.Literal("true")),
      },
      success: Schema.Array(
        Schema.Struct({
          id: Schema.String,
          messages: Schema.Array(Schema.String),
          unread: Schema.Array(Schema.String),
        })
      ),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Every conversation `conversations` would list, over all its pages, with the messages of each in the folder, and the unread ones wherever they are: what to change to clear it. `withoutUnread` leaves `unread` empty, and answers sooner.",
      })
    ),
    HttpApiEndpoint.get("conversation", "/conversations/:id", {
      error: conversationErrors,
      params: { id: Schema.String },
      query: { ...ofAccount, folder: Schema.String },
      success: Conversation,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "A conversation with the bodies of its messages. Reading it changes no flag. `folder` tells Spam and Trash, kept apart, from the rest.",
      })
    ),
    HttpApiEndpoint.post("changeConversations", "/conversations/changes", {
      error: [...conversationErrors, ...agentErrors],
      payload: ConversationChange,
      query: ofAccount,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Files, marks, stars or deletes conversations. One gone meanwhile is left out.",
      })
    ),
    HttpApiEndpoint.get("attachment", "/messages/:uid/attachments/:part", {
      error: attachmentErrors,
      params: { part: Schema.String, uid: PositiveFromString },
      query: { ...ofAccount, folder: Schema.String },
      success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
    }).annotateMerge(
      OpenApi.annotations({
        description: "A file of a message, to download.",
      })
    ),
    HttpApiEndpoint.post("unsubscribe", "/messages/:uid/unsubscribe", {
      error: [...folderErrors, notUnsubscribed],
      params: { uid: PositiveFromString },
      query: { ...ofAccount, folder: Schema.String },
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Asks the sender of a message to take the account off its list, by the `OneClick` or the `Mail` the message offers.",
      })
    ),
    HttpApiEndpoint.get("subscriptions", "/subscriptions", {
      error: folderErrors,
      query: { ...ofAccount, sender: Schema.optionalKey(Schema.String) },
      success: SubscriptionList,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "The subscriptions of all the mail but Spam and Trash, or only those of the address `sender`. Asked again, it looks further back than where it stopped.",
      })
    ),
    HttpApiEndpoint.post("endSubscription", "/subscriptions/end", {
      error: [
        ...folderErrors,
        ...agentErrors,
        MailNotMoved.pipe(HttpApiSchema.status(BAD_GATEWAY)),
        SubscriptionNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
        UnsubscribeNeedsUser.pipe(HttpApiSchema.status(FORBIDDEN)),
        notUnsubscribed,
      ],
      payload: SubscriptionEnd,
      query: ofAccount,
      success: Schema.Struct({ moved: Schema.Int }),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Unsubscribes by what the newest message of a subscription offers, then moves its messages to the trash, and says how many. When the unsubscribing fails, nothing moves.",
      })
    ),
    HttpApiEndpoint.get("senderPicture", "/sender-picture", {
      error: notConnected,
      query: {
        ...ofAccount,
        address: EmailAddress,
        authenticated: Schema.optionalKey(Schema.Literal("true")),
      },
      success: [
        Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
        HttpApiSchema.NoContent,
      ],
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "The logo of a sender's domain (BIMI), else their Gravatar, else nothing. It asks both from the server. Only an `authenticated` message may show a logo.",
      })
    ),
    HttpApiEndpoint.get("contacts", "/contacts", {
      error: readErrors,
      query: ofAccount,
      success: Schema.Array(Correspondent),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Who the User writes to, the most written to first, from their latest sent messages.",
      })
    ),
    HttpApiEndpoint.post("send", "/messages", {
      error: [
        ...attachmentErrors,
        MessageRefused.pipe(HttpApiSchema.status(UNPROCESSABLE)),
      ],
      payload: OutgoingMessage,
      query: ofAccount,
    }).annotateMerge(
      OpenApi.annotations({
        description: "Sends a message; Gmail keeps it among the sent ones.",
      })
    ),
    HttpApiEndpoint.post("saveDraft", "/drafts", {
      error: attachmentErrors,
      payload: OutgoingMessage,
      query: ofAccount,
      success: Schema.Struct({ messageId: Schema.String }),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Keeps a message among Gmail's drafts, in place of the one it `replaces`.",
      })
    ),
    HttpApiEndpoint.post("discardDraft", "/drafts/discard", {
      error: readErrors,
      payload: Schema.Struct({ messageId: Schema.String }),
      query: ofAccount,
    }).annotateMerge(
      OpenApi.annotations({
        description: "Deletes a draft for good, as Gmail's own button does.",
      })
    )
  )
  .prefix("/mail") {}
