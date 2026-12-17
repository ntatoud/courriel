import { Match } from "effect";

import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";
import type {
  SignatureRefused,
  SignatureSource,
} from "@courriel/contracts/signature";

import { isHtmlSignature } from "#/modules/compose/html-signature.ts";
import { imagesOf } from "#/modules/compose/message-html.ts";
import {
  keptSignature,
  openSignature,
  replaceSignature,
} from "#/modules/compose/signature.ts";
import { answerAboutFilters } from "#/modules/desktop/answer-about-filters.ts";
import { openHtml, openMarkdown } from "#/modules/signature/signature-html.ts";
import { hasRoomFor } from "#/modules/signature/signature-limit.ts";
import { toldSignature } from "#/modules/signature/told-signature.ts";

type Answer = typeof AgentAnswer.Type;

const refused = (reason: (typeof SignatureRefused.Type)["reason"]) =>
  ({ _tag: "SignatureRefused", reason }) satisfies Answer;

const signatureOf = (account: string) => {
  const html = keptSignature(account);

  return (
    isHtmlSignature(html)
      ? { _tag: "Signature", html: openHtml(html).source }
      : { _tag: "Signature", markdown: openMarkdown(html).source }
  ) satisfies Answer;
};

const propose = (account: string, signature: typeof SignatureSource.Type) => {
  const isHtml = "html" in signature;
  const written = isHtml ? signature.html : signature.markdown;
  const before = keptSignature(account);

  if (!openSignature(account).isKept) {
    return refused("NoRoom");
  }

  if (!hasRoomFor(written, before)) {
    return refused("TooLarge");
  }

  const opened = isHtml ? openHtml(before) : openMarkdown(before);
  const html = opened.toHtml(written);
  const known = new Set(imagesOf(before));

  const stranger = [...opened.imagesIn(written), ...imagesOf(html)].find(
    (src) => !known.has(src)
  );

  if (stranger !== undefined) {
    return refused(stranger.startsWith("image-") ? "ImageUnknown" : "ImageNew");
  }

  return hasRoomFor(html, before)
    ? ({
        _tag: "Proposal",
        before,
        html,
        text: toldSignature(html),
      } satisfies Answer)
    : refused("TooLarge");
};

const keep = (
  account: string,
  { before, html }: { readonly before: string; readonly html: string }
) => {
  if (keptSignature(account) !== before) {
    return refused("SignatureChanged");
  }

  // WARNING: replacing the signature forgets what the User wrote and this device had no room for.
  return openSignature(account).isKept && replaceSignature(account, html)
    ? signatureOf(account)
    : refused("NoRoom");
};

/** Answers what the desktop app asks about what this device keeps for one of `accounts`, for an agent. */
export const answerAgent = (
  { account, ask }: typeof AgentQuestion.Type,
  accounts: readonly string[]
) => {
  if (!accounts.includes(account)) {
    return refused("AccountUnknown");
  }

  return Match.valueTags(ask, {
    AddFilter: (asked) => answerAboutFilters(account, asked),
    Check: (asked) => propose(account, asked),
    Keep: (asked) => keep(account, asked),
    Read: () => signatureOf(account),
    ReadFilters: (asked) => answerAboutFilters(account, asked),
    ReplaceFilter: (asked) => answerAboutFilters(account, asked),
  });
};
