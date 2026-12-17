import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";
import type { SignatureRefused } from "@courriel/contracts/signature";

import { imagesOf } from "#/modules/compose/message-html.ts";
import {
  keptSignature,
  openSignature,
  replaceSignature,
} from "#/modules/compose/signature.ts";
import { openMarkdown } from "#/modules/signature/signature-html.ts";
import { hasRoomFor } from "#/modules/signature/signature-limit.ts";
import { toldSignature } from "#/modules/signature/told-signature.ts";

type Answer = typeof AgentAnswer.Type;

const refused = (reason: (typeof SignatureRefused.Type)["reason"]) =>
  ({ _tag: "SignatureRefused", reason }) satisfies Answer;

const signatureOf = (account: string) =>
  ({
    _tag: "Signature",
    markdown: openMarkdown(keptSignature(account)).source,
  }) satisfies Answer;

const propose = (account: string, written: string) => {
  const before = keptSignature(account);

  if (!openSignature(account).isKept) {
    return refused("NoRoom");
  }

  if (!hasRoomFor(written, before)) {
    return refused("TooLarge");
  }

  const markdown = openMarkdown(before);
  const html = markdown.toHtml(written);
  const known = new Set(imagesOf(before));

  const stranger = [...markdown.imagesIn(written), ...imagesOf(html)].find(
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

/** Answers what the desktop app asks about the signature of one of `accounts`, for an agent: only `Keep` changes it. */
export const answerAgent = (
  { account, ask }: typeof AgentQuestion.Type,
  accounts: readonly string[]
) => {
  if (!accounts.includes(account)) {
    return refused("AccountUnknown");
  }

  if (ask._tag === "Read") {
    return signatureOf(account);
  }

  return ask._tag === "Check"
    ? propose(account, ask.markdown)
    : keep(account, ask);
};
