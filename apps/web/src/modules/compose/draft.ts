import { Effect, Schema } from "effect";

import type { Conversation } from "@courriel/contracts/mail/conversation";
import type { ConversationMessage } from "@courriel/contracts/mail/conversation-message";
import { Correspondent } from "@courriel/contracts/mail/correspondent";
import { formatDateTime } from "@courriel/i18n/format";
import { m } from "@courriel/i18n/messages";

import { quoteOf, splitQuote } from "#/modules/compose/message-html.ts";
import { isUnwritten } from "#/modules/compose/signature.ts";
import { distinct, keyOf } from "#/modules/mail/correspondents.ts";
import { DraftHome } from "#/modules/mail/hidden-drafts.ts";

const People = Schema.Array(Correspondent);

const ForwardedFile = Schema.Struct({
  folder: Schema.String,
  name: Schema.String,
  part: Schema.String,
  size: Schema.Number,
  type: Schema.String.pipe(Schema.withDecodingDefaultKey(Effect.succeed(""))),
  uid: Schema.Number,
});

/** The words of a message being written, which this device keeps; `quote` is what it answers or forwards, `home` the conversation of a draft Gmail has. */
export const DraftWords = Schema.Struct({
  bcc: People,
  cc: People,
  forwarded: Schema.Array(ForwardedFile),
  home: Schema.NullOr(DraftHome).pipe(
    Schema.withDecodingDefaultKey(Effect.succeed(null))
  ),
  html: Schema.String,
  id: Schema.String,
  inReplyTo: Schema.NullOr(Schema.String),
  quote: Schema.String,
  references: Schema.Array(Schema.String),
  replaces: Schema.NullOr(Schema.String),
  subject: Schema.String,
  to: People,
});

interface NewFile {
  readonly file: File;
  readonly id: string;
}

export interface Draft extends Readonly<typeof DraftWords.Type> {
  readonly account: string;
  readonly files: readonly NewFile[];
}

type Person = typeof Correspondent.Type;

const newId = () => crypto.randomUUID();

export const filesOf = (files: readonly File[]) =>
  files.map((file) => ({ file, id: newId() }));

export const blankDraft = (account: string) =>
  ({
    account,
    bcc: [],
    cc: [],
    files: [],
    forwarded: [],
    home: null,
    html: "",
    id: newId(),
    inReplyTo: null,
    quote: "",
    references: [],
    replaces: null,
    subject: "",
    to: [],
  }) satisfies Draft;

const withPrefix = (subject: string, prefix: string, known: RegExp) =>
  known.test(subject) ? subject : `${prefix} ${subject}`.trim();

const REPLY = /^\s*(?:re|rép)\s*:/iu;
const FORWARD = /^\s*(?:fwd?|tr)\s*:/iu;

const written = ({ address, name }: Person) =>
  name === "" ? address : `${name} <${address}>`;

const dateOf = ({ date }: ConversationMessage) =>
  date === null ? "" : formatDateTime(date);

const threadOf = ({ messageId, references }: ConversationMessage) => ({
  inReplyTo: messageId,
  references:
    messageId === null ? references : [...new Set([...references, messageId])],
});

const answeredBy = (message: ConversationMessage, email: string) => {
  const { from, replyTo, to } = message;

  if (from !== null && keyOf(from) === email.toLowerCase()) {
    return distinct(to);
  }

  return distinct(replyTo.length > 0 ? replyTo : [from ?? []].flat());
};

export const othersOf = (message: ConversationMessage, email: string) =>
  distinct(
    [...message.to, ...message.cc],
    [email.toLowerCase(), ...answeredBy(message, email).map(keyOf)]
  );

export const replyDraft = (
  message: ConversationMessage,
  email: string,
  { isToAll }: { readonly isToAll: boolean }
) =>
  ({
    ...blankDraft(email),
    ...threadOf(message),
    cc: isToAll ? othersOf(message, email) : [],
    quote: quoteOf(
      message,
      [
        m.compose_quote_intro({
          date: dateOf(message),
          name: message.from === null ? "" : written(message.from),
        }),
      ],
      { isIndented: true }
    ),
    subject: withPrefix(message.subject, "Re:", REPLY),
    to: answeredBy(message, email),
  }) satisfies Draft;

const carried = ({ attachments, uid }: ConversationMessage, folder: string) =>
  attachments.map(({ name, part, size, type }) => ({
    folder,
    name,
    part,
    size,
    type,
    uid,
  }));

interface Origin {
  readonly account: string;
  readonly folder: string;
}

export const forwardDraft = (
  message: ConversationMessage,
  { account, folder }: Origin
) =>
  ({
    ...blankDraft(account),
    ...threadOf(message),
    forwarded: carried(message, folder),
    quote: quoteOf(
      message,
      [
        `---------- ${m.compose_forwarded()} ----------`,
        m.compose_forward_from({
          name: message.from === null ? "" : written(message.from),
        }),
        m.compose_forward_date({ date: dateOf(message) }),
        m.compose_forward_subject({ subject: message.subject }),
        m.compose_forward_to({ names: message.to.map(written).join(", ") }),
      ],
      { isIndented: false }
    ),
    subject: withPrefix(message.subject, "Fwd:", FORWARD),
  }) satisfies Draft;

/** A draft Gmail keeps, to write on: the one that takes its place carries its files over. */
export const reopenedDraft = (
  message: ConversationMessage,
  {
    account,
    conversation: { id, messages },
    folder,
  }: Origin & { readonly conversation: Conversation }
) => {
  const { own, quote } = splitQuote(message);

  return {
    ...blankDraft(account),
    bcc: message.bcc,
    cc: message.cc,
    forwarded: carried(message, folder),
    home: {
      folder,
      id,
      messages: messages.map(({ draft, messageId }) => ({ draft, messageId })),
    },
    html: own,
    inReplyTo: message.references.at(-1) ?? null,
    quote,
    references: message.references,
    replaces: message.messageId,
    subject: message.subject,
    to: message.to,
  } satisfies Draft;
};

/** Nothing the User would miss: no words, no recipient, no file. */
export const isBlank = (draft: Draft) =>
  isUnwritten(draft.html, draft.account) &&
  [
    draft.to,
    draft.cc,
    draft.bcc,
    draft.files,
    draft.forwarded,
    draft.subject.trim(),
  ].every(({ length }) => length === 0);
