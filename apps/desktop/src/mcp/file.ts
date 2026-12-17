import { Effect } from "effect";

import { cut, MAX_BODY, withUntrusted } from "#/mcp/describe.ts";
import { visible } from "#/mcp/plain-text.ts";
import { refuse } from "#/mcp/refused.ts";

const MAX_IMAGE_BYTES = 3_000_000;

const BINARY = /[^\P{Cc}\t\n\v\f\r]/u;

const decode = (content: Uint8Array) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(content);
  } catch {
    return new TextDecoder("windows-1252").decode(content);
  }
};

/** A file of a message as an agent can read it: an image, or the start of a text. */
export const describeFile = Effect.fnUntraced(function* describeFile(
  account: string,
  { content, type }: { readonly content: Uint8Array; readonly type: string }
) {
  if (type.startsWith("image/")) {
    return content.length > MAX_IMAGE_BYTES
      ? yield* refuse(
          "This image is too large to read here. Ask the User to open it in Courriel."
        )
      : {
          _tag: "Image" as const,
          data: content,
          text: withUntrusted({ account }, "The image that follows."),
          type,
        };
  }

  const text = decode(content);

  if (BINARY.test(text)) {
    return yield* refuse(
      "This file is neither a text nor an image. Ask the User to open it in Courriel."
    );
  }

  const shown = visible(text);

  return {
    _tag: "Text" as const,
    text: withUntrusted(
      { account, length: shown.length },
      cut(shown, MAX_BODY)
    ),
  };
});
