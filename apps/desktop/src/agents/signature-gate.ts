import { Option, Schema } from "effect";

import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";
import { EmailAddress } from "@courriel/contracts/mail/email-address";
import { AgentApi, SignatureSource } from "@courriel/contracts/signature";

import { isShownWhole } from "#/agents/approval-text.ts";
import { refusedWith } from "#/agents/approval.ts";
import type { approvals } from "#/agents/approval.ts";
import { refuseAgent } from "#/agents/guard.ts";
import { inTime } from "#/agents/in-time.ts";

const { read, set } = AgentApi.groups.signature.endpoints;

export const SIGNATURE_PATH = read.path;

const HTTP_UNAVAILABLE = 503;

// WARNING: asked twice around the 50 seconds of an approval, the page has to leave an agent under its usual minute.
const PAGE_PATIENCE_MS = 4000;

type Question = typeof AgentQuestion.Type;

/** Asks the page, which may never answer: `null` when it is not there. */
export type AskPage = (
  question: Question
) => Promise<typeof AgentAnswer.Type | null>;

const decodeAccount = Schema.decodeUnknownOption(EmailAddress);

const decodeSignature = Schema.decodeUnknownOption(
  Schema.fromJsonString(SignatureSource)
);

const told = (answer: typeof AgentAnswer.Type | null) => {
  if (answer?._tag === "Signature") {
    return Response.json(
      "html" in answer ? { html: answer.html } : { markdown: answer.markdown }
    );
  }

  return answer?._tag === "SignatureRefused"
    ? refusedWith(answer)
    : Response.json({ _tag: "PageNotReady" }, { status: HTTP_UNAVAILABLE });
};

/** Reads a signature from the page that keeps it, and changes it once the User approves the very words it will have. */
export const signatureGate = ({
  askPage,
  inApproval,
}: {
  readonly askPage: AskPage;
  readonly inApproval: ReturnType<typeof approvals>;
}) => {
  const askFor =
    (account: string, signal: AbortSignal) => async (ask: Question["ask"]) => {
      const until = Date.now() + PAGE_PATIENCE_MS;

      try {
        return await inTime(
          PAGE_PATIENCE_MS,
          signal,
          async () => await askPage({ account, ask, until })
        );
      } catch {
        return null;
      }
    };

  const change = async (
    account: string,
    signature: typeof SignatureSource.Type,
    signal: AbortSignal
  ) => {
    const askIt = askFor(account, signal);

    return await inApproval(signal, async (approve) => {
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
    });
  };

  return async (
    {
      body,
      method,
      url,
    }: { readonly body: string; readonly method: string; readonly url: URL },
    signal: AbortSignal
  ) => {
    const account = Option.getOrNull(
      decodeAccount(url.searchParams.get("account"))
    );

    if (account === null) {
      return refuseAgent();
    }

    if (method === read.method) {
      return told(await askFor(account, signal)({ _tag: "Read" }));
    }

    const signature = decodeSignature(body);

    return method === set.method && Option.isSome(signature)
      ? await change(account, signature.value, signal)
      : refuseAgent();
  };
};
