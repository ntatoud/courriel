import { Option, Schema } from "effect";

import type { AgentChange } from "@courriel/contracts/agents";
import { Api } from "@courriel/contracts/api";

const { endpoints } = Api.groups.mail;

// WARNING: an agent reads mail anyone can write: with one way to send, such a mail could have it send the rest out.
const ALLOWED = [
  "accounts",
  "attachment",
  "changeConversations",
  "conversation",
  "conversations",
  "createLabel",
  "deleteLabel",
  "folders",
  "renameLabel",
] as const satisfies readonly (keyof typeof endpoints)[];

const HTTP_FORBIDDEN = 403;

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

const endpointOf = (method: string, pathname: string) =>
  ALLOWED.find(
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

const labelIn = (name: (typeof ALLOWED)[number], body: string) =>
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
}

const urlOf = (path: string, origin: string) =>
  path.startsWith("/") && URL.canParse(origin + path)
    ? new URL(origin + path)
    : null;

/**
 * Passes an agent's request on to the API, `answer`, when it asks for an endpoint an agent may use, and refuses any
 * other. Nothing of its headers goes through, and nothing of the answer's but its type: no cookie, either way.
 */
export const agentGate =
  ({
    answer,
    onChange,
    origin,
  }: {
    readonly answer: (request: Request) => Promise<Response>;
    readonly onChange: (change: typeof AgentChange.Type) => void;
    readonly origin: string;
  }) =>
  async ({ body, method, path }: Asked) => {
    const url = urlOf(path, origin);
    const name = url === null ? undefined : endpointOf(method, url.pathname);

    if (url === null || name === undefined) {
      return Response.json(
        { _tag: "AgentRefused" },
        { status: HTTP_FORBIDDEN }
      );
    }

    const isRead = method === "GET";

    const response = await answer(
      new Request(
        url,
        isRead
          ? {}
          : { body, headers: { "content-type": "application/json" }, method }
      )
    );

    if (response.ok && !isRead) {
      onChange({
        account: url.searchParams.get("account") ?? "",
        label: labelIn(name, body),
      });
    }

    const type = response.headers.get("content-type");

    return new Response(response.body, {
      headers: type === null ? {} : { "content-type": type },
      status: response.status,
    });
  };
