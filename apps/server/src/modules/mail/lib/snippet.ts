import type { FetchMessageObject } from "imapflow";

import type { Connection } from "#/modules/mail/lib/connection.ts";
import {
  fetchParts,
  isText,
  partsOf,
  textOf,
} from "#/modules/mail/lib/parts.ts";

const BYTES_READ = 4096;
const LENGTH = 160;
const LAST_CODE_POINT = 0x10_ff_ff;

const ENTITIES = new Map([
  ["amp", "&"],
  ["apos", "'"],
  ["gt", ">"],
  ["lt", "<"],
  ["nbsp", " "],
  ["quot", '"'],
]);

const entity = (whole: string, name: string) => {
  if (!name.startsWith("#")) {
    return ENTITIES.get(name) ?? " ";
  }

  const code = Number(name.replace("#", "").replace(/^x/iu, "0x"));

  return Number.isInteger(code) && code > 0 && code <= LAST_CODE_POINT
    ? String.fromCodePoint(code)
    : whole;
};

const withoutTags = (html: string) =>
  html
    .replaceAll(/<!--.*?(?:-->|$)/gsu, " ")
    .replaceAll(
      /<(?<tag>style|script|head|title)\b.*?(?:<\/\k<tag>\s*>|$)/gisu,
      " "
    )
    .replaceAll(/<[^>]*(?:>|$)/gu, " ")
    .replaceAll(/&(?<name>#?\w+);/gu, entity);

const INVISIBLE = /\u{AD}|\u{34F}|[\u{200B}-\u{200F}]|\u{2060}|\u{FEFF}/gu;

const shorten = (text: string) =>
  text
    .replaceAll(/<?https?:\/\/\S+/gu, " ")
    .replaceAll(INVISIBLE, "")
    .replaceAll(/\s+/gu, " ")
    .trim()
    .slice(0, LENGTH);

const keyOf = ({ emailId, uid }: FetchMessageObject) => emailId ?? String(uid);

export const readSnippets = async (
  { client, snippets }: Connection,
  messages: readonly FetchMessageObject[]
) => {
  const wanted = messages.flatMap((message) => {
    const texts = partsOf(message.bodyStructure).filter(isText);
    const part = texts.find(({ type }) => type === "text/plain") ?? texts[0];

    return part === undefined || snippets.has(keyOf(message))
      ? []
      : [{ key: keyOf(message), part, uid: message.uid }];
  });

  const contents = await fetchParts(
    client,
    wanted.map(({ part, uid }) => ({ parts: [part], uid })),
    BYTES_READ
  );

  for (const { key, part, uid } of wanted) {
    const content = contents.get(uid)?.get(part.part);

    if (content !== undefined) {
      const text = textOf(part, content, BYTES_READ);

      snippets.set(
        key,
        shorten(part.type === "text/html" ? withoutTags(text) : text)
      );
    }
  }

  return (message: FetchMessageObject) => snippets.get(keyOf(message)) ?? "";
};
