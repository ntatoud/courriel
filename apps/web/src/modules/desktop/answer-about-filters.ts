import { Equal } from "effect";

import type { FilterRefused } from "@courriel/contracts/agent-filters";
import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";

import {
  deleteFilter,
  filtersOf,
  keepFilter,
} from "#/modules/filters/kept-filters.ts";

type Answer = typeof AgentAnswer.Type;

type Ask = Extract<
  (typeof AgentQuestion.Type)["ask"],
  { readonly _tag: "AddFilter" | "ReadFilters" | "ReplaceFilter" }
>;

const refused = (reason: (typeof FilterRefused.Type)["reason"]) =>
  ({ _tag: "FilterRefused", reason }) satisfies Answer;

const told = (account: string) =>
  ({
    _tag: "Filters",
    filters: filtersOf(account).map(({ filter, id }) => ({ filter, id })),
  }) satisfies Answer;

const replace = (
  email: string,
  { before, filter, id }: Extract<Ask, { readonly _tag: "ReplaceFilter" }>
) => {
  const kept = filtersOf(email).find((each) => each.id === id);

  if (kept === undefined || !Equal.equals(kept.filter, before)) {
    return refused("FilterChanged");
  }

  if (filter === null) {
    deleteFilter(id);

    return told(email);
  }

  return keepFilter({ email, filter, id }) ? told(email) : refused("NoRoom");
};

export const answerAboutFilters = (email: string, ask: Ask) => {
  if (ask._tag === "ReadFilters") {
    return told(email);
  }

  if (ask._tag === "ReplaceFilter") {
    return replace(email, ask);
  }

  return keepFilter({ email, filter: ask.filter, id: crypto.randomUUID() })
    ? told(email)
    : refused("NoRoom");
};
