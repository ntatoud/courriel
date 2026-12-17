import { Array as Arr } from "effect";
import type { ImapFlow, MessageStructureObject } from "imapflow";

export interface Part {
  readonly charset: string;
  readonly encoding: string;
  readonly id: string | null;
  readonly isAttached: boolean;
  readonly name: string | null;
  readonly part: string;
  readonly size: number;
  readonly type: string;
}

const DECODED_PER_BASE64_BYTE = 0.73;

const decodedSize = (size: number, encoding: string) =>
  encoding.toLowerCase() === "base64"
    ? Math.round(size * DECODED_PER_BASE64_BYTE)
    : size;

const partOf = ({
  disposition,
  dispositionParameters,
  encoding = "",
  id,
  parameters,
  part = "1",
  size = 0,
  type,
}: MessageStructureObject) => {
  const name = dispositionParameters?.filename ?? parameters?.name ?? null;

  return {
    charset: parameters?.charset ?? "utf-8",
    encoding: encoding.toLowerCase(),
    id: id?.replaceAll(/^<|>$/gu, "") ?? null,
    isAttached: disposition === "attachment" || name !== null,
    name,
    part,
    size: decodedSize(size, encoding),
    type,
  } satisfies Part;
};

/** The parts of a message that hold content, in order; a forwarded message counts as one. */
export const partsOf = (
  structure: MessageStructureObject | undefined
): readonly Part[] => {
  if (structure === undefined) {
    return [];
  }

  return structure.type.startsWith("multipart/")
    ? (structure.childNodes ?? []).flatMap(partsOf)
    : [partOf(structure)];
};

export const isText = ({ isAttached, type }: Part) =>
  !isAttached && (type === "text/plain" || type === "text/html");

const CHARACTERS_OF_BASE64 = /[^\d+/A-Za-z]/gu;

const BYTES_PER_GROUP = 4;

const decodeBase64 = (content: Buffer) => {
  const encoded = content
    .toString("latin1")
    .replaceAll(CHARACTERS_OF_BASE64, "");

  const whole = encoded.length - (encoded.length % BYTES_PER_GROUP);

  return Buffer.from(
    encoded.length === content.length ? encoded.slice(0, whole) : encoded,
    "base64"
  );
};

const HEXADECIMAL = 16;

const decodeQuotedPrintable = (content: Buffer) =>
  Buffer.from(
    content
      .toString("latin1")
      .replaceAll(/[=][\t ]*\r?\n|=$/gu, "")
      .replaceAll(/[=](?<code>[\dA-Fa-f]{2})/gu, (_match, code: string) =>
        String.fromCodePoint(Number.parseInt(code, HEXADECIMAL))
      ),
    "latin1"
  );

export const decodePart = ({ encoding }: Part, content: Buffer) => {
  if (encoding === "base64") {
    return decodeBase64(content);
  }

  return encoding === "quoted-printable"
    ? decodeQuotedPrintable(content)
    : content;
};

const decoderOf = (charset: string) => {
  try {
    return new TextDecoder(charset);
  } catch {
    return new TextDecoder();
  }
};

const CUT_ESCAPE = /[=](?:[\t ]*\r?|[\dA-Fa-f])$/u;

const withoutCutEscape = ({ encoding }: Part, content: Buffer) =>
  encoding === "quoted-printable"
    ? Buffer.from(content.toString("latin1").replace(CUT_ESCAPE, ""), "latin1")
    : content;

export const textOf = (
  part: Part,
  content: Buffer,
  maxLength = Number.POSITIVE_INFINITY
) =>
  decoderOf(part.charset)
    .decode(
      decodePart(
        part,
        content.length < maxLength ? content : withoutCutEscape(part, content)
      )
    )
    .replaceAll("\r\n", "\n");

interface Wanted {
  readonly parts: readonly Part[];
  readonly uid: number;
}

/**
 * The content of parts of messages of the selected mailbox, by `uid` then part, no longer than `maxLength` each.
 * Messages built alike are asked together: most conversations take one command.
 */
export const fetchParts = async (
  client: ImapFlow,
  wanted: readonly Wanted[],
  maxLength?: number
) => {
  const alike = Arr.groupBy(
    wanted.filter(({ parts }) => parts.length > 0),
    ({ parts }) => parts.map(({ part }) => part).join(",")
  );

  const fetched = await Promise.all(
    Object.entries(alike).map(
      async ([keys, messages]) =>
        await client.fetchAll(
          messages.map(({ uid }) => uid).join(","),
          {
            bodyParts: keys
              .split(",")
              .map((key) =>
                maxLength === undefined ? key : { key, maxLength }
              ),
          },
          { uid: true }
        )
    )
  );

  return new Map(
    fetched
      .flat()
      .map(({ bodyParts = new Map<string, Buffer>(), uid }) => [uid, bodyParts])
  );
};
