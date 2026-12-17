import { Hash, Option, Schema } from "effect";

import { DraftWords } from "#/modules/compose/draft.ts";
import type { Draft } from "#/modules/compose/draft.ts";
import { imagesOf, withImages } from "#/modules/compose/message-html.ts";
import { keptSignature } from "#/modules/compose/signature.ts";

const LONE_KEY = "compose-draft";

const keyOf = (account: string) => `${LONE_KEY}:${account}`;

const Kept = Schema.fromJsonString(DraftWords);

const decode = Schema.decodeUnknownOption(Kept);
const encode = Schema.encodeSync(Kept);

const decodeLone = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({ draft: DraftWords, email: Schema.String })
  )
);

const SIGNED = "signature-image:";

const isInside = (src: string) => src.startsWith("data:");

// WARNING: named by its place, an image would become another once the signature changes.
const nameOf = (src: string) => `${SIGNED}${src.length}-${Hash.string(src)}`;

const withoutCopies = (draft: Draft) => {
  const signed = imagesOf(keptSignature(draft.account));

  const html = withImages(draft.html, (src) => {
    if (!isInside(src)) {
      return src;
    }

    return signed.includes(src) ? nameOf(src) : null;
  });

  return { ...draft, html };
};

const withCopies = (html: string, account: string) => {
  if (!html.includes(SIGNED)) {
    return html;
  }

  const signed = new Map(
    imagesOf(keptSignature(account)).map((src) => [nameOf(src), src])
  );

  return withImages(html, (src) =>
    src.startsWith(SIGNED) ? (signed.get(src) ?? null) : src
  );
};

const withoutImages = (draft: Draft) => ({
  ...withoutCopies(draft),
  quote: withImages(draft.quote, (src) => (isInside(src) ? null : src)),
});

const isStored = (key: string, draft: Draft) => {
  try {
    localStorage.setItem(key, encode(draft));

    return true;
  } catch {
    return false;
  }
};

/**
 * Keeps the message being written in an account on this device, in case the app goes away before Gmail has it, and
 * tells whether there was room for it. Its files are not kept, and its images give way before its words do.
 */
export const keepDraft = (draft: Draft) => {
  const key = keyOf(draft.account);

  const isKept =
    isStored(key, draft) ||
    isStored(key, withoutCopies(draft)) ||
    isStored(key, withoutImages(draft));

  if (!isKept && keptDraft(draft.account)?.id !== draft.id) {
    localStorage.removeItem(key);
  }

  return isKept;
};

export const keptDraft = (account: string) =>
  decode(localStorage.getItem(keyOf(account))).pipe(
    Option.map(
      (words) =>
        ({
          ...words,
          account,
          files: [],
          html: withCopies(words.html, account),
        }) satisfies Draft
    ),
    Option.getOrNull
  );

/** Gives its account the draft of before each had its own. */
export const adoptDraft = () => {
  const lone = decodeLone(localStorage.getItem(LONE_KEY));

  if (Option.isSome(lone)) {
    const { draft, email } = lone.value;
    keepDraft({ ...draft, account: email.toLowerCase(), files: [] });
  }

  localStorage.removeItem(LONE_KEY);
};

export const forgetKept = (account: string) => {
  localStorage.removeItem(keyOf(account));
};
