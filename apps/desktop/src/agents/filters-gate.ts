import { Option, Schema } from "effect";

import { AgentApi } from "@courriel/contracts/agent-api";
import { FilterChange } from "@courriel/contracts/agent-filters";
import type { AccountFilters } from "@courriel/contracts/agent-filters";
import type { AgentAnswer, AgentQuestion } from "@courriel/contracts/agents";
import { Folder, labelFolder } from "@courriel/contracts/mail/folder";

import { refusedWith } from "#/agents/approval.ts";
import type { Act, approvals } from "#/agents/approval.ts";
import { noAnswer, pageGate } from "#/agents/ask-page.ts";
import type { AskPage, Changing } from "#/agents/ask-page.ts";

const { folders } = AgentApi.groups.mail.endpoints;

export const FILTERS_PATH = AgentApi.groups.filters.endpoints.list.path;

const HTTP_BAD_GATEWAY = 502;

const decodeChange = Schema.decodeUnknownOption(
  Schema.fromJsonString(FilterChange)
);

const decodeFolders = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Array(Folder))
);

type Change = typeof FilterChange.Type;

interface Plan {
  readonly act: Act;
  readonly ask: (typeof AgentQuestion.Type)["ask"];
}

const told = (answer: typeof AgentAnswer.Type | null) =>
  answer?._tag === "Filters"
    ? Response.json({ filters: answer.filters })
    : noAnswer(answer);

const planOf = (
  wanted: Change,
  account: string,
  kept: (typeof AccountFilters.Type)["filters"]
) => {
  if (wanted._tag === "Create") {
    const { filter } = wanted;

    return {
      act: { account, action: "CreateFilter", filter },
      ask: { _tag: "AddFilter", filter },
    } satisfies Plan;
  }

  const { id } = wanted;
  const before = kept.find((each) => each.id === id)?.filter;

  if (before === undefined) {
    return null;
  }

  return wanted._tag === "Delete"
    ? ({
        act: { account, action: "DeleteFilter", filter: before },
        ask: { _tag: "ReplaceFilter", before, filter: null, id },
      } satisfies Plan)
    : ({
        act: { account, action: "UpdateFilter", before, filter: wanted.filter },
        ask: { _tag: "ReplaceFilter", before, filter: wanted.filter, id },
      } satisfies Plan);
};

const changeKept = async (
  wanted: Change,
  { account, approve, askIt }: Changing
) => {
  const kept = await askIt({ _tag: "ReadFilters" });

  if (kept?._tag !== "Filters") {
    return told(kept);
  }

  const plan = planOf(wanted, account, kept.filters);

  return plan === null
    ? refusedWith({ _tag: "FilterRefused", reason: "FilterUnknown" })
    : ((await approve(plan.act)) ?? told(await askIt(plan.ask)));
};

/** Reads the filters from the page that keeps them, and changes one once the User approves what it will do. */
export const filtersGate = ({
  answer,
  ...given
}: {
  readonly answer: (request: Request) => Promise<Response>;
  readonly askPage: AskPage;
  readonly inApproval: ReturnType<typeof approvals>;
}) => {
  const whyNoLabel = async (name: string, account: string, url: URL) => {
    const asked = new URL(folders.path, url);
    asked.search = new URLSearchParams({ account }).toString();
    const response = await answer(new Request(asked));

    if (!response.ok) {
      return response;
    }

    const listed = Option.getOrNull(decodeFolders(await response.text()));

    if (listed === null) {
      return refusedWith({ _tag: "MailUnreachable" }, HTTP_BAD_GATEWAY);
    }

    return listed.some(({ id }) => id === labelFolder(name))
      ? null
      : refusedWith({ _tag: "FilterRefused", reason: "LabelUnknown" });
  };

  return pageGate({
    ...given,
    change: async (wanted: Change, changing) => {
      const why =
        wanted._tag === "Delete"
          ? null
          : await whyNoLabel(
              wanted.filter.label,
              changing.account,
              changing.url
            );

      return why ?? (await changeKept(wanted, changing));
    },
    decode: decodeChange,
    read: async (askIt) => told(await askIt({ _tag: "ReadFilters" })),
  });
};
