import { Schema } from "effect";

import { AccountFilters, FilterRefused } from "#/agent-filters.ts";
import { MailFilter } from "#/mail/mail-filter.ts";
import { SignatureRefused, SignatureSource } from "#/signature.ts";

/** The Preference, `on` or `off`, that lets the agents of this computer in: the page sets it, the desktop app follows it. */
export const AGENTS_COOKIE = "agents";

/** What follows `mcp add` in the command that gives an agent the MCP server: the desktop app sets it, as the page cannot know its paths. */
export const AGENT_SERVER_COOKIE = "agent-server";

export const AGENT_CHANGE_EVENT = "courriel:agent-change";

export const AgentChange = Schema.Struct({
  account: Schema.String,
  label: Schema.NullOr(
    Schema.Struct({ from: Schema.String, to: Schema.NullOr(Schema.String) })
  ),
});

/** The desktop app asks the page with it, as the page keeps the signatures and the filters: the page takes the event, and answers once. */
export const AGENT_QUESTION_EVENT = "courriel:agent-question";

/** What the app asks the page for an agent. A `before` is what the User saw: what is no longer so is left as it is. The page leaves it once `until` has passed: the agent was told it did not answer. */
export const AgentQuestion = Schema.Struct({
  account: Schema.String,
  ask: Schema.Union([
    Schema.TaggedStruct("Read", {}),
    ...SignatureSource.members.map(({ fields }) =>
      Schema.TaggedStruct("Check", fields)
    ),
    Schema.TaggedStruct("Keep", {
      before: Schema.String,
      html: Schema.String,
    }),
    Schema.TaggedStruct("ReadFilters", {}),
    Schema.TaggedStruct("AddFilter", { filter: MailFilter }),
    Schema.TaggedStruct("ReplaceFilter", {
      before: MailFilter,
      filter: Schema.NullOr(MailFilter),
      id: Schema.String,
    }),
  ]),
  until: Schema.Finite,
});

/** A `Proposal` is what `Check` answers: the `html` to keep in place of `before`, and its `text` for the User to approve. */
export const AgentAnswer = Schema.Union([
  ...SignatureSource.members.map(({ fields }) =>
    Schema.TaggedStruct("Signature", fields)
  ),
  Schema.TaggedStruct("Proposal", {
    before: Schema.String,
    html: Schema.String,
    text: Schema.String,
  }),
  SignatureRefused,
  Schema.TaggedStruct("Filters", AccountFilters.fields),
  FilterRefused,
]);
