// WARNING: a message is hostile: each branch takes what it starts, or fails at its first characters, so no input backtracks.
const TOKEN =
  /"(?:[^"\\\n]+|\\[^])*"?|'(?:[^'\\\n]+|\\[^])*'?|\/\*[^]*?(?:\*\/|$)|url\(\s*(?:[^"'\s()\\]|\\[^])(?:[^)\\]+|\\[^])*\)?|\s+|#?(?:[\w\-\u{80}-\u{10FFFF}]+|\\[^\n])+|[^]/giu;

const CLOSERS = new Map([
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
]);

const follow = (open: string[], token: string) => {
  const closer = CLOSERS.get(token);

  if (closer !== undefined) {
    open.push(closer);
  } else if (token === open.at(-1)) {
    open.pop();
  }
};

const isBlank = (token: string) => /^(?:\s|\/\*)/u.test(token);

const isEnd = (token: string | undefined) => token === ";" || token === "}";

const tokensOf = (css: string) => {
  try {
    return css.match(TOKEN) ?? [];
  } catch {
    // WARNING: a token of millions of escapes overflows the regex's stack, which would take the whole page down.
    return [css];
  }
};

/** Cuts a style sheet or a `style` into its rules' preludes and its declarations, each with the `;`, `{` or `}` that ends it. */
export const statementsOf = (css: string) => {
  const statements: string[][] = [];
  const open: string[] = [];
  let statement: string[] = [];

  for (const token of tokensOf(css)) {
    statement.push(token);

    if (open.length === 0 && (isEnd(token) || token === "{")) {
      statements.push(statement);
      statement = [];
    } else {
      follow(open, token);
    }
  }

  return [...statements, statement];
};

/** The declaration a statement holds, or `null` for what is none, such as a selector. */
export const declarationOf = (statement: readonly string[]) => {
  const start = statement.findIndex((token) => !isBlank(token));

  const colon = statement.findIndex(
    (token, index) => index > start && !isBlank(token)
  );

  const last = statement.at(-1);
  const name = statement[start];

  if (name === undefined || statement[colon] !== ":" || last === "{") {
    return null;
  }

  const end = isEnd(last) ? last : "";
  const value = statement.slice(colon + 1, end === "" ? undefined : -1);

  return { end, name, value };
};

/** The function that starts at `start`, closed even where the sender left it open, and how many tokens it takes. */
export const functionAt = (tokens: readonly string[], start: number) => {
  const open: string[] = [];
  let size = 1;

  do {
    follow(open, tokens[start + size] ?? "");
    size += 1;
  } while (open.length > 0 && start + size < tokens.length);

  let missing = "";

  for (const closer of open) {
    missing = `${closer}${missing}`;
  }

  return {
    size,
    text: `${tokens.slice(start, start + size).join("")}${missing}`,
  };
};

const isLast = (statement: readonly string[]) =>
  isEnd(statement.at(-1)) ? statement.at(-1) === "}" : true;

export const propertyAt = (
  statements: readonly (readonly string[])[],
  index: number
) => {
  const [at, rule, variable, brace] = (statements[index] ?? []).filter(
    (token) => !isBlank(token)
  );

  if (
    at !== "@" ||
    rule?.toLowerCase() !== "property" ||
    variable === undefined ||
    brace !== "{"
  ) {
    return null;
  }

  const declarations: { name: string; value: readonly string[] }[] = [];

  for (let next = index + 1; next < statements.length; next += 1) {
    const statement = statements[next] ?? [];
    const declaration = declarationOf(statement);

    if (declaration !== null) {
      declarations.push(declaration);
    }

    if (isLast(statement)) {
      break;
    }
  }

  return { declarations, variable };
};
