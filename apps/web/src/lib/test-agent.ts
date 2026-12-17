import { Deferred, Effect } from "effect";

import { AGENT_QUESTION_EVENT } from "@courriel/contracts/agents";
import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";

import { me } from "#/lib/test-mail.tsx";

const PATIENCE_MS = 10_000;

export const askPage = async (
  ask: (typeof AgentQuestion.Type)["ask"],
  {
    account = me.address,
    until = Date.now() + PATIENCE_MS,
  }: { readonly account?: string; readonly until?: number } = {}
) => {
  const answered = Effect.runSync(
    Deferred.make<typeof AgentAnswer.Type | null>()
  );

  const reply = (answer: typeof AgentAnswer.Type | null) => {
    Effect.runSync(Deferred.succeed(answered, answer));
  };

  const asked = new CustomEvent(AGENT_QUESTION_EVENT, {
    cancelable: true,
    detail: { question: { account, ask, until }, reply },
  });

  if (globalThis.dispatchEvent(asked)) {
    reply(null);
  }

  return await Effect.runPromise(Deferred.await(answered));
};
