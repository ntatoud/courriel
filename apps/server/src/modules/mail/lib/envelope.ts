import { Array as Arr, Option, pipe } from "effect";
import type { FetchMessageObject, MessageAddressObject } from "imapflow";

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

const isReceived = ({ labels = new Set() }: FetchMessageObject) =>
  !labels.has(String.raw`\Sent`) || labels.has(String.raw`\Inbox`);

const lastOf = (
  messages: Arr.NonEmptyReadonlyArray<FetchMessageObject>,
  isWanted: (message: FetchMessageObject) => boolean
) =>
  pipe(
    messages,
    Arr.findLast((message) => !isDraft(message) && isWanted(message))
  );

/** The newest message of a conversation, from its oldest, but a draft. */
export const newestOf = (
  messages: Arr.NonEmptyReadonlyArray<FetchMessageObject>
) =>
  lastOf(messages, () => true).pipe(
    Option.getOrElse(() => Arr.lastNonEmpty(messages))
  );

/** The message that marks a conversation unread: an answer of the User is in no folder that counts it. */
export const newestReceivedOf = (
  messages: Arr.NonEmptyReadonlyArray<FetchMessageObject>
) =>
  lastOf(messages, isReceived).pipe(Option.getOrElse(() => newestOf(messages)));
