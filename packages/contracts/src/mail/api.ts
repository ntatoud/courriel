import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";

import { ConversationChange } from "#/mail/conversation-change.ts";
import { ConversationList } from "#/mail/conversation-list.ts";
import { Conversation } from "#/mail/conversation.ts";
import { Correspondent } from "#/mail/correspondent.ts";
import { MailCredentials } from "#/mail/credentials.ts";
import {
  AttachmentNotFound,
  ConversationNotFound,
  FolderNotFound,
  LabelRefused,
  MailCredentialsRefused,
  MailNotConnected,
  MailUnreachable,
  MessageRefused,
} from "#/mail/errors.ts";
import { Folder } from "#/mail/folder.ts";
import { LabelName } from "#/mail/label-name.ts";
import { OutgoingMessage } from "#/mail/outgoing-message.ts";

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const CONFLICT = 409;
const UNPROCESSABLE = 422;
const BAD_GATEWAY = 502;

const refused = MailCredentialsRefused.pipe(HttpApiSchema.status(FORBIDDEN));
const unreachable = MailUnreachable.pipe(HttpApiSchema.status(BAD_GATEWAY));

const readErrors = [
  MailNotConnected.pipe(HttpApiSchema.status(UNAUTHORIZED)),
  refused,
  unreachable,
] as const;

const folderErrors = [
  ...readErrors,
  FolderNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
] as const;

const writeErrors = [
  ...folderErrors,
  AttachmentNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
] as const;

const labelErrors = [
  ...folderErrors,
  LabelRefused.pipe(HttpApiSchema.status(CONFLICT)),
] as const;

const PositiveFromString = Schema.FiniteFromString.check(
  Schema.isInt(),
  Schema.isGreaterThan(0)
);

export class MailApi extends HttpApiGroup.make("mail")
  .add(
    HttpApiEndpoint.get("account", "/account", {
      success: Schema.Struct({ email: Schema.NullOr(Schema.String) }),
    }).annotateMerge(
      OpenApi.annotations({
        description: "The connected Gmail address, `null` without one.",
      })
    ),
    HttpApiEndpoint.post("connect", "/account", {
      error: [refused, unreachable],
      payload: MailCredentials,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Checks the credentials with Gmail, then keeps them in an HttpOnly cookie: the server stores nothing.",
      })
    ),
    HttpApiEndpoint.delete("disconnect", "/account").annotateMerge(
      OpenApi.annotations({ description: "Forgets the connected account." })
    ),
    HttpApiEndpoint.get("folders", "/folders", {
      error: readErrors,
      success: Schema.Array(Folder),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Gmail's own folders, then the labels of the User, each with how many messages it holds.",
      })
    ),
    HttpApiEndpoint.post("createLabel", "/labels", {
      error: labelErrors,
      payload: Schema.Struct({ name: LabelName }),
    }).annotateMerge(OpenApi.annotations({ description: "Adds a label." })),
    HttpApiEndpoint.post("renameLabel", "/labels/rename", {
      error: labelErrors,
      payload: Schema.Struct({ name: Schema.String, to: LabelName }),
    }).annotateMerge(
      OpenApi.annotations({
        description: "Renames a label, and those under it with it.",
      })
    ),
    HttpApiEndpoint.post("deleteLabel", "/labels/delete", {
      error: labelErrors,
      payload: Schema.Struct({ name: Schema.String }),
    }).annotateMerge(
      OpenApi.annotations({
        description: "Removes a label; its messages stay in the account.",
      })
    ),
    HttpApiEndpoint.get("conversations", "/conversations", {
      error: folderErrors,
      query: {
        before: Schema.optionalKey(PositiveFromString),
        folder: Schema.String,
        search: Schema.optionalKey(Schema.String),
      },
      success: ConversationList,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Conversations of a folder, the newest first. `search` takes what Gmail's own search box takes (`from:ada is:unread`), `before` the `next` of the page before.",
      })
    ),
    HttpApiEndpoint.get("conversation", "/conversations/:id", {
      error: [
        ...folderErrors,
        ConversationNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
      ],
      params: { id: Schema.String },
      query: { folder: Schema.String },
      success: Conversation,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "A conversation with the bodies of its messages. Reading it changes no flag. `folder` tells Spam and Trash, kept apart, from the rest.",
      })
    ),
    HttpApiEndpoint.post("changeConversations", "/conversations/changes", {
      error: folderErrors,
      payload: ConversationChange,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Files, marks, stars or deletes conversations. One gone meanwhile is left out.",
      })
    ),
    HttpApiEndpoint.get("attachment", "/messages/:uid/attachments/:part", {
      error: [
        ...folderErrors,
        AttachmentNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
      ],
      params: { part: Schema.String, uid: PositiveFromString },
      query: { folder: Schema.String },
      success: Schema.Uint8Array.pipe(HttpApiSchema.asUint8Array()),
    }).annotateMerge(
      OpenApi.annotations({
        description: "A file of a message, to download.",
      })
    ),
    HttpApiEndpoint.get("contacts", "/contacts", {
      error: readErrors,
      success: Schema.Array(Correspondent),
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Who the User writes to, the most written to first, from their latest sent messages.",
      })
    ),
    HttpApiEndpoint.post("send", "/messages", {
      error: [
        ...writeErrors,
        MessageRefused.pipe(HttpApiSchema.status(UNPROCESSABLE)),
      ],
      payload: OutgoingMessage,
    }).annotateMerge(
      OpenApi.annotations({
        description: "Sends a message; Gmail keeps it among the sent ones.",
      })
    ),
    HttpApiEndpoint.post("saveDraft", "/drafts", {
      error: writeErrors,
      payload: OutgoingMessage,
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
    }).annotateMerge(
      OpenApi.annotations({
        description: "Deletes a draft for good, as Gmail's own button does.",
      })
    )
  )
  .prefix("/mail") {}
