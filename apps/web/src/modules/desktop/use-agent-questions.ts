import { useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { Option, Schema } from "effect";
import { useEffect } from "react";

import {
  AGENT_QUESTION_EVENT,
  AgentQuestion,
} from "@courriel/contracts/agents";
import type { AgentAnswer } from "@courriel/contracts/agents";

import { accountsQuery } from "#/modules/accounts/accounts-query.ts";

type Reply = (answer: typeof AgentAnswer.Type | null) => void;

const decode = Schema.decodeUnknownOption(
  Schema.Struct({
    question: AgentQuestion,
    reply: Schema.declare(
      (value: unknown): value is Reply => typeof value === "function"
    ),
  })
);

const answerTo = async (
  queryClient: QueryClient,
  question: typeof AgentQuestion.Type
) => {
  try {
    const [{ answerAgent }, accounts] = await Promise.all([
      import("#/modules/desktop/answer-agent.ts"),
      queryClient.query({ ...accountsQuery(), staleTime: "static" }),
    ]);

    return Date.now() > question.until
      ? null
      : answerAgent(
          question,
          accounts.map(({ email }) => email)
        );
  } catch {
    return null;
  }
};

/** Answers the desktop app, which has no other way to reach what the page keeps. */
export const useAgentQuestions = () => {
  const queryClient = useQueryClient();

  useEffect(() => {
    const answer = async (
      question: typeof AgentQuestion.Type,
      reply: Reply
    ) => {
      reply(await answerTo(queryClient, question));
    };

    const onQuestion = (event: Event) => {
      const asked =
        event instanceof CustomEvent ? decode(event.detail) : Option.none();

      if (Option.isNone(asked)) {
        return;
      }

      const { question, reply } = asked.value;
      event.preventDefault();

      void answer(question, reply);
    };

    globalThis.addEventListener(AGENT_QUESTION_EVENT, onQuestion);

    return () => {
      globalThis.removeEventListener(AGENT_QUESTION_EVENT, onQuestion);
    };
  }, [queryClient]);
};
