import { Array as Arr, Option, pipe } from "effect";
import type {
  FetchMessageObject,
  ImapFlow,
  MessageAddressObject,
} from "imapflow";

export const validDate = (date: Date | string | undefined) => {
  const parsed = new Date(date ?? Number.NaN);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const peopleOf = (addresses: readonly MessageAddressObject[] = []) =>
  addresses.flatMap(({ address = "", name = "" }) =>
    address === "" && name === "" ? [] : [{ address, name }]
  );

export const senderOf = ({ envelope }: FetchMessageObject) =>
  peopleOf(envelope?.from)[0] ?? null;

export const dateOf = ({ envelope, internalDate }: FetchMessageObject) =>
  validDate(envelope?.date) ?? validDate(internalDate);

export const hasFlag = ({ flags }: FetchMessageObject, flag: string) =>
  flags?.has(`\\${flag}`) ?? false;

export const isDraft = (message: FetchMessageObject) =>
  hasFlag(message, "Draft") ||
  (message.labels?.has(String.raw`\Draft`) ?? false);

/** WARNING: Gmail leaves `\Inbox` out of the labels of the messages it lists in the inbox itself. */
export const withInboxLabel = (
  { mailbox }: ImapFlow,
  messages: readonly FetchMessageObject[]
) =>
  mailbox !== false && mailbox.path === "INBOX"
    ? messages.map((message) => ({
        ...message,
        labels: new Set([...(message.labels ?? []), String.raw`\Inbox`]),
      }))
    : messages;

/** Whether it came to the User, from whichever of their addresses they send: one they sent to themselves did. */
export const isReceived = (message: FetchMessageObject) => {
  const { labels = new Set() } = message;

  return (
    !isDraft(message) &&
    (!labels.has(String.raw`\Sent`) || labels.has(String.raw`\Inbox`))
  );
};

/** The newest message of a conversation, from its oldest, but a draft. */
export const newestOf = (
  messages: Arr.NonEmptyReadonlyArray<FetchMessageObject>
) =>
  pipe(
    messages,
    Arr.findLast((message) => !isDraft(message)),
    Option.getOrElse(() => Arr.lastNonEmpty(messages))
  );

/** The message that marks a conversation unread: an answer of the User is in no folder that counts it. */
export const newestReceivedOf = (
  messages: Arr.NonEmptyReadonlyArray<FetchMessageObject>
) =>
  pipe(
    messages,
    Arr.findLast(isReceived),
    Option.getOrElse(() => newestOf(messages))
  );
