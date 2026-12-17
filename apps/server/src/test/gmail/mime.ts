export interface Entity {
  readonly body: string;
  readonly children: readonly Entity[];
  readonly headers: ReadonlyMap<string, string>;
  readonly subtype: string;
  readonly type: string;
}

const parameterOf = (value: string, name: string) => {
  const found = new RegExp(`;\\s*${name}="?(?<value>[^";]+)"?`, "iu").exec(
    value
  );

  return found?.groups?.value;
};

const headerLines = (head: string) =>
  head
    .replaceAll(/\r\n[\t ]+/gu, " ")
    .split("\r\n")
    .map((line) => {
      const colon = line.indexOf(":");

      return [line.slice(0, colon), line.slice(colon + 1).trim()] as const;
    });

/** From the source, since `Entity` keeps one header of a name. */
export const headerFieldsOf = (source: string, names: readonly string[]) => {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  const [head = ""] = source.split("\r\n\r\n");

  return headerLines(head)
    .filter(([name]) => wanted.has(name.toLowerCase()))
    .map(([name, value]) => `${name}: ${value}\r\n`)
    .join("");
};

export const readEntity = (source: string): Entity => {
  const split = source.indexOf("\r\n\r\n");
  const head = split === -1 ? source : source.slice(0, split);
  const body = split === -1 ? "" : source.slice(split + "\r\n\r\n".length);

  const headers = new Map(
    headerLines(head).map(([name, value]) => [name.toLowerCase(), value])
  );

  const contentType = headers.get("content-type") ?? "text/plain";

  const [type = "", subtype = ""] = (contentType.split(";")[0] ?? "").split(
    "/"
  );

  const boundary = parameterOf(contentType, "boundary");

  return {
    body,
    children:
      boundary === undefined
        ? []
        : body
            .split(`--${boundary}`)
            .slice(1, -1)
            .map((part) => readEntity(part.replaceAll(/^\r\n|\r\n$/gu, ""))),
    headers,
    subtype,
    type,
  };
};

export const partAt = (entity: Entity, key: string) => {
  if (entity.children.length === 0) {
    return key === "1" ? entity : undefined;
  }

  let found: Entity | undefined = entity;

  for (const index of key.split(".")) {
    found = found?.children[Number(index) - 1];
  }

  return found;
};

const quote = (value: string | undefined) =>
  value === undefined ? "NIL" : JSON.stringify(value);

const parametersOf = (value: string, names: readonly string[]) => {
  const found = names.flatMap((name) => {
    const parameter = parameterOf(value, name);

    return parameter === undefined ? [] : [quote(name), quote(parameter)];
  });

  return found.length === 0 ? "NIL" : `(${found.join(" ")})`;
};

export const structureOf = (entity: Entity): string => {
  if (entity.children.length > 0) {
    return `(${entity.children.map(structureOf).join("")} ${quote(entity.subtype)})`;
  }

  const contentType = entity.headers.get("content-type") ?? "";
  const disposition = entity.headers.get("content-disposition");

  const described =
    disposition === undefined
      ? "NIL"
      : `(${quote(disposition.split(";")[0])} ${parametersOf(disposition, ["filename"])})`;

  const lines =
    entity.type === "text" ? ` ${entity.body.split("\r\n").length}` : "";

  return `(${[
    quote(entity.type),
    quote(entity.subtype),
    parametersOf(contentType, ["charset", "name"]),
    quote(entity.headers.get("content-id")),
    "NIL",
    quote(entity.headers.get("content-transfer-encoding") ?? "7BIT"),
    Buffer.byteLength(entity.body),
  ].join(" ")}${lines} NIL ${described} NIL)`;
};

const addressesOf = (value: string | undefined) => {
  const addresses = (value ?? "").matchAll(
    /(?:"?(?<name>[^"<>,]*?)"?\s*<)?(?<user>[^\s<>,@]+)@(?<host>[^\s<>,]+)>?/gu
  );

  const written = [...addresses].map(
    ({ groups }) =>
      `(${quote(groups?.name)} NIL ${quote(groups?.user)} ${quote(groups?.host)})`
  );

  return written.length === 0 ? "NIL" : `(${written.join("")})`;
};

export const envelopeOf = ({ headers }: Entity) => {
  const from = addressesOf(headers.get("from"));
  const replyTo = headers.get("reply-to");

  return `(${[
    quote(headers.get("date")),
    quote(headers.get("subject")),
    from,
    from,
    replyTo === undefined ? from : addressesOf(replyTo),
    addressesOf(headers.get("to")),
    addressesOf(headers.get("cc")),
    addressesOf(headers.get("bcc")),
    quote(headers.get("in-reply-to")),
    quote(headers.get("message-id")),
  ].join(" ")})`;
};
