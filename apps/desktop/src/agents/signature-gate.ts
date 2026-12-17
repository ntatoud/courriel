import { Schema } from "effect";

import { AgentApi } from "@courriel/contracts/agent-api";
import type { AgentAnswer } from "@courriel/contracts/agents";
import { SignatureSource } from "@courriel/contracts/signature";

import { isShownWhole } from "#/agents/approval-text.ts";
import { refusedWith } from "#/agents/approval.ts";
import type { approvals } from "#/agents/approval.ts";
import { noAnswer, pageGate } from "#/agents/ask-page.ts";
import type { AskPage, Changing } from "#/agents/ask-page.ts";

export const SIGNATURE_PATH = AgentApi.groups.signature.endpoints.read.path;

const decodeSignature = Schema.decodeUnknownOption(
  Schema.fromJsonString(SignatureSource)
);

const told = (answer: typeof AgentAnswer.Type | null) => {
  if (answer?._tag === "Signature") {
    return Response.json(
      "html" in answer ? { html: answer.html } : { markdown: answer.markdown }
    );
  }

  return noAnswer(answer);
};

const change = async (
  signature: typeof SignatureSource.Type,
  { account, approve, askIt }: Changing
) => {
  const proposal = await askIt({ _tag: "Check", ...signature });

  if (proposal?._tag !== "Proposal") {
    return told(proposal);
  }

  const { before, html, text } = proposal;

  if (!isShownWhole(text)) {
    return refusedWith({ _tag: "SignatureRefused", reason: "TooLong" });
  }

  return (
    (await approve({ account, action: "SetSignature", text })) ??
    told(await askIt({ _tag: "Keep", before, html }))
  );
};

/** Reads a signature from the page that keeps it, and changes it once the User approves the very words it will have. */
export const signatureGate = (given: {
  readonly askPage: AskPage;
  readonly inApproval: ReturnType<typeof approvals>;
}) =>
  pageGate({
    ...given,
    change,
    decode: decodeSignature,
    read: async (askIt) => told(await askIt({ _tag: "Read" })),
  });
