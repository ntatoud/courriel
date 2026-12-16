import { Option, Schema } from "effect";

import { DraftWords } from "#/modules/compose/draft.ts";
import type { Draft } from "#/modules/compose/draft.ts";

const KEY = "compose-draft";

const Kept = Schema.fromJsonString(
  Schema.Struct({ draft: DraftWords, email: Schema.String })
);

const decode = Schema.decodeUnknownOption(Kept);
const encode = Schema.encodeSync(Kept);

/** Keeps the message being written on this device, in case the app goes away before Gmail has it. Its files are not kept. */
export const keepDraft = (email: string, draft: Draft) => {
  try {
    localStorage.setItem(KEY, encode({ draft, email }));
  } catch {
    localStorage.removeItem(KEY);
  }
};

export const keptDraft = (email: string) =>
  decode(localStorage.getItem(KEY)).pipe(
    Option.filter((kept) => kept.email === email),
    Option.map(({ draft }) => ({ ...draft, files: [] }) satisfies Draft),
    Option.getOrNull
  );

export const forgetKept = () => {
  localStorage.removeItem(KEY);
};
