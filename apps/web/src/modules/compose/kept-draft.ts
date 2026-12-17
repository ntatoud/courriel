import { Option, Schema } from "effect";

import { DraftWords } from "#/modules/compose/draft.ts";
import type { Draft } from "#/modules/compose/draft.ts";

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

/** Keeps the message being written in an account on this device, in case the app goes away before Gmail has it. Its files are not kept. */
export const keepDraft = (draft: Draft) => {
  const key = keyOf(draft.account);

  try {
    localStorage.setItem(key, encode(draft));
  } catch {
    localStorage.removeItem(key);
  }
};

export const keptDraft = (account: string) =>
  decode(localStorage.getItem(keyOf(account))).pipe(
    Option.map((words) => ({ ...words, account, files: [] }) satisfies Draft),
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
