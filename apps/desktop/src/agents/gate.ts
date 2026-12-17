import { Option, Schema } from "effect";

import type { AgentChange } from "@courriel/contracts/agents";
import { Api } from "@courriel/contracts/api";

import { approvals } from "#/agents/approval.ts";
import type { AskUser } from "#/agents/approval.ts";
import type { AskPage } from "#/agents/ask-page.ts";
import { FILTERS_PATH, filtersGate } from "#/agents/filters-gate.ts";
import { agentGuard, refuseAgent } from "#/agents/guard.ts";
import { SIGNATURE_PATH, signatureGate } from "#/agents/signature-gate.ts";

const { endpoints } = Api.groups.mail;

// WARNING: an agent reads mail anyone can write: with one way to choose what is sent, or to whom, such a mail could have it send the rest out.
const READS = [
  "accounts",
  "attachment",
  "conversation",
  "conversations",
  "folders",
  "subscriptions",
] as const satisfies readonly (keyof typeof endpoints)[];

const WRITES = [
  "changeConversations",
  "createLabel",
  "deleteLabel",
  "endSubscription",
  "renameLabel",
] as const satisfies readonly (keyof typeof endpoints)[];

const isAt = (pathname: string, template: string) => {
  const given = pathname.split("/");
  const wanted = template.split("/");

  return (
    given.length === wanted.length &&
    wanted.every(
      (segment, index) =>
        segment === given[index] ||
        (segment.startsWith(":") && given[index] !== "")
    )
  );
};

const endpointOf = <Name extends keyof typeof endpoints>(
  names: readonly Name[],
  method: string,
  pathname: string
) =>
  names.find(
    (name) =>
      endpoints[name].method === method && isAt(pathname, endpoints[name].path)
  );

const decodeLabel = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      name: Schema.String,
      to: Schema.NullOr(Schema.String).pipe(Schema.optionalKey),
    })
  )
);

const labelIn = (name: (typeof WRITES)[number], body: string) =>
  name === "renameLabel" || name === "deleteLabel"
    ? Option.getOrNull(
        Option.map(decodeLabel(body), ({ name: from, to = null }) => ({
          from,
          to,
        }))
      )
    : null;

interface Asked {
  readonly body: string;
  readonly method: string;
  readonly path: string;
  readonly signal: AbortSignal;
}

const urlOf = (path: string, origin: string) =>
  path.startsWith("/") && URL.canParse(origin + path)
    ? new URL(origin + path)
    : null;

const withoutHeaders = (response: Response) => {
  const type = response.headers.get("content-type");

  return new Response(response.body, {
    headers: type === null ? {} : { "content-type": type },
    status: response.status,
  });
};

/**
 * Passes an agent's request on to the API, `answer`, when it asks for an endpoint an agent may use, and refuses any
 * other. A signature and the filters are the page's to answer, which `askPage` asks. What deletes, unsubscribes, signs or filters waits for the User, whom `ask` asks, and is dropped once `signal` aborts. Nothing of the
 * request's headers goes through, and nothing of the answer's but its type: no cookie, either way.
 */
export const agentGate = ({
  answer,
  ask,
  askPage,
  onChange,
  origin,
}: {
  readonly answer: (request: Request) => Promise<Response>;
  readonly ask: AskUser;
  readonly askPage: AskPage;
  readonly onChange: (change: typeof AgentChange.Type) => void;
  readonly origin: string;
}) => {
  const inApproval = approvals(ask);
  const guard = agentGuard({ answer, inApproval });
  const signature = signatureGate({ askPage, inApproval });
  const filters = filtersGate({ answer, askPage, inApproval });

  const write = async (
    name: (typeof WRITES)[number],
    asked: { readonly body: string; readonly url: URL },
    signal: AbortSignal
  ) => {
    const cleared = await guard[name](asked, signal);

    if (cleared instanceof Response) {
      return cleared;
    }

    const { body, url } = cleared;

    const response = await answer(
      new Request(url, {
        body,
        headers: { "content-type": "application/json" },
        method: endpoints[name].method,
      })
    );

    const mayHaveChanged = response.ok || name === "endSubscription";

    if (mayHaveChanged) {
      onChange({
        account: url.searchParams.get("account") ?? "",
        label: labelIn(name, body),
      });
    }

    return response;
  };

  return async ({ body, method, path, signal }: Asked) => {
    const url = urlOf(path, origin);

    if (url === null) {
      return refuseAgent();
    }

    if (url.pathname === SIGNATURE_PATH) {
      return await signature({ body, method, url }, signal);
    }

    if (url.pathname === FILTERS_PATH) {
      return withoutHeaders(await filters({ body, method, url }, signal));
    }

    if (endpointOf(READS, method, url.pathname) !== undefined) {
      return withoutHeaders(await answer(new Request(url)));
    }

    const name = endpointOf(WRITES, method, url.pathname);

    return name === undefined
      ? refuseAgent()
      : withoutHeaders(await write(name, { body, url }, signal));
  };
};
