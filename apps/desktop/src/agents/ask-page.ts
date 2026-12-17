import { Option, Schema } from "effect";

import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";
import { EmailAddress } from "@courriel/contracts/mail/email-address";

import { refusedWith } from "#/agents/approval.ts";
import type { approvals } from "#/agents/approval.ts";
import { refuseAgent } from "#/agents/guard.ts";
import { inTime } from "#/agents/in-time.ts";

const HTTP_UNAVAILABLE = 503;

// WARNING: asked twice around the 50 seconds of an approval, the page has to leave an agent under its usual minute.
const PAGE_PATIENCE_MS = 4000;

type Question = typeof AgentQuestion.Type;

/** Asks the page, which may never answer: `null` when it is not there. */
export type AskPage = (
  question: Question
) => Promise<typeof AgentAnswer.Type | null>;

interface PageRequest {
  readonly body: string;
  readonly method: string;
  readonly url: URL;
}

const decodeAccount = Schema.decodeUnknownOption(EmailAddress);

const accountIn = ({ searchParams }: URL) =>
  Option.getOrNull(decodeAccount(searchParams.get("account")));

const askingFor =
  (askPage: AskPage, account: string, signal: AbortSignal) =>
  async (ask: Question["ask"]) => {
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

/** Why the page gave no answer to pass on: it refused, or is not there. */
export const noAnswer = (answer: typeof AgentAnswer.Type | null) =>
  answer?._tag === "SignatureRefused" || answer?._tag === "FilterRefused"
    ? refusedWith(answer)
    : refusedWith({ _tag: "PageNotReady" }, HTTP_UNAVAILABLE);

type Approve = Parameters<Parameters<ReturnType<typeof approvals>>[1]>[0];

/** What a change of what the page keeps is made with. */
export interface Changing {
  readonly account: string;
  readonly approve: Approve;
  readonly askIt: ReturnType<typeof askingFor>;
  readonly url: URL;
}

/** Lets an agent read what the page keeps, and `change` it one call after the other: `change` asks the User. */
export const pageGate =
  <Wanted>({
    askPage,
    change,
    decode,
    inApproval,
    read,
  }: {
    readonly askPage: AskPage;
    readonly change: (wanted: Wanted, changing: Changing) => Promise<Response>;
    readonly decode: (body: string) => Option.Option<Wanted>;
    readonly inApproval: ReturnType<typeof approvals>;
    readonly read: (askIt: Changing["askIt"]) => Promise<Response>;
  }) =>
  async ({ body, method, url }: PageRequest, signal: AbortSignal) => {
    const account = accountIn(url);

    if (account === null) {
      return refuseAgent();
    }

    const askIt = askingFor(askPage, account, signal);

    if (method === "GET") {
      return await read(askIt);
    }

    const wanted = decode(body);

    return method === "POST" && Option.isSome(wanted)
      ? await inApproval(
          signal,
          async (approve) =>
            await change(wanted.value, { account, approve, askIt, url })
        )
      : refuseAgent();
  };
