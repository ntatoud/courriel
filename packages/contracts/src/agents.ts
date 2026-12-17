import { Schema } from "effect";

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
