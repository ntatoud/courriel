import { AgentFiltersApi } from "#/agent-filters.ts";
import { Api } from "#/api.ts";
import { SignatureApi } from "#/signature.ts";

/** What the desktop app answers an agent: the API, as far as its gate goes, and what only its page keeps. */
export const AgentApi = Api.add(SignatureApi, AgentFiltersApi);
