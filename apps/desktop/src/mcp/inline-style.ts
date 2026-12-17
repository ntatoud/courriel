const WIDE = "inherit|initial|unset|revert|revert-layer";

const NUMBER = String.raw`(?:\d*\.)?\d+`;

const UNIT =
  "%|px|pt|pc|in|cm|mm|q|r?(?:em|ex|ch|cap|ic|lh)|[dls]?v(?:[bhiw]|min|max)|cq(?:[bhiw]|min|max)";

const SIZE = String.raw`\+?(?:0+|0*\.0+|${NUMBER}(?:${UNIT}))`;

const COMPUTED = String.raw`(?:calc|clamp|max|min)\(.*\)`;

const only = (value: string) => new RegExp(`^(?:${value}|${WIDE})$`, "su");

const VALID: ReadonlyMap<string, RegExp> = new Map([
  [
    "display",
    only(
      "none|contents|block|inline|flow|flow-root|list-item|run-in|flex|grid|math|ruby(?:-[a-z]+)?|table(?:-[a-z]+)*|inline-(?:block|flex|grid|table)|-webkit-(?:inline-)?(?:box|flex)"
    ),
  ],
  [
    "font-size",
    only(
      `${SIZE}|${COMPUTED}|(?:xx?-)?small|medium|(?:x{1,3}-)?large|smaller|larger|math`
    ),
  ],
  ["opacity", only(`[+-]?${NUMBER}%?|${COMPUTED}`)],
  ["visibility", only("visible|hidden|collapse")],
  [
    "white-space",
    only("normal|nowrap|pre|pre-wrap|pre-line|break-spaces|preserve"),
  ],
]);

const FONT_SIZE = new RegExp(`^(?:${SIZE})(?=/|$)`, "u");

const AROUND = /^(?:inherit|unset|revert|revert-layer)$/u;

const RELATIVE = /(?:%|(?<!r)(?:em|ex|ch|cap|ic|lh)|smaller|larger|math)$/u;

const PRESERVED = /^(?:pre|preserve|break-spaces)/u;

// WARNING: a string, brackets or an escape may hold a `;`, which then ends no declaration.
const DECLARATION = /(?:"[^"]*"?|'[^']*'?|\([^)]*\)?|\\[\s\S]?|[^"'(;\\])+/gu;

const ESCAPE = /\\(?:(?<code>[\da-f]{1,6})\s?|(?<itself>[^\n]))/giu;

const IMPORTANT = /!\s*important$/u;

const LAST_CODE_POINT = 0x10_ff_ff;

const withoutComments = (style: string) =>
  style
    .split("/*")
    .map((piece, index) => {
      if (index === 0) {
        return piece;
      }

      const end = piece.indexOf("*/");

      return end === -1 ? "" : piece.slice(end + 2);
    })
    .join("");

const withoutEscapes = (text: string) =>
  text.replaceAll(ESCAPE, (_match, code?: string, itself?: string) =>
    code === undefined
      ? (itself ?? "")
      : String.fromCodePoint(
          Math.min(Number.parseInt(code, 16), LAST_CODE_POINT)
        )
  );

const isZero = (value: string | undefined) =>
  Number(/^\+?(?<number>[\d.]+)/u.exec(value ?? "")?.groups?.number ?? "1") ===
  0;

const declarationOf = (written: string) => {
  const colon = written.indexOf(":");
  const name = withoutEscapes(written.slice(0, colon)).trim().toLowerCase();

  const full = withoutEscapes(written.slice(colon + 1))
    .trim()
    .toLowerCase();

  const value = full.replace(IMPORTANT, "").trimEnd();
  const isImportant = value !== full;

  if (name !== "font") {
    return { isImportant, name, value };
  }

  const sizes = value.split(/\s+/u).map((part) => FONT_SIZE.exec(part)?.[0]);

  return {
    isImportant,
    name: "font-size",
    value: sizes.find((size) => size !== undefined) ?? "",
  };
};

export interface Inherited {
  readonly isInvisible: boolean;
  readonly isPreserved: boolean;
  readonly isTiny: boolean;
}

/** What a `style` attribute sets of the properties that hide or lay out text, as a browser settles it: it ignores an unknown value, and the last of a property wins unless one is `!important`. */
export const declarationsOf = (style: string) => {
  const settled = new Map<string, string>();
  const important = new Set<string>();

  for (const [written] of withoutComments(style).matchAll(DECLARATION)) {
    const { isImportant, name, value } = declarationOf(written);
    const isKept = isImportant || !important.has(name);

    if (isKept && VALID.get(name)?.test(value) === true) {
      settled.set(name, value);

      if (isImportant) {
        important.add(name);
      }
    }
  }

  return settled;
};

const isTiny = (size: string | undefined, isAroundTiny: boolean) =>
  size === undefined ||
  AROUND.test(size) ||
  (isAroundTiny && RELATIVE.test(size))
    ? isAroundTiny
    : isZero(size);

const isInvisible = (
  visibility: string | undefined,
  isAroundInvisible: boolean
) =>
  visibility === undefined || AROUND.test(visibility)
    ? isAroundInvisible
    : visibility === "hidden" || visibility === "collapse";

const isPreserved = (
  whiteSpace: string | undefined,
  isAroundPreserved: boolean
) =>
  whiteSpace === undefined || AROUND.test(whiteSpace)
    ? isAroundPreserved
    : PRESERVED.test(whiteSpace);

export const inheritedBy = (
  declarations: ReadonlyMap<string, string>,
  around: Inherited
) => ({
  isInvisible: isInvisible(declarations.get("visibility"), around.isInvisible),
  isPreserved: isPreserved(declarations.get("white-space"), around.isPreserved),
  isTiny: isTiny(declarations.get("font-size"), around.isTiny),
});

export const isTransparent = (declarations: ReadonlyMap<string, string>) => {
  const opacity = declarations.get("opacity");

  return isZero(opacity) || opacity?.startsWith("-") === true;
};
