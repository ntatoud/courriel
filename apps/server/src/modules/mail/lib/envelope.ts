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
