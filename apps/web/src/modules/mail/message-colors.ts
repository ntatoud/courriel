import { ACCENT_DARK_SURFACE_COLOR } from "@courriel/brand/background-color";
import type { ColorSchemeValue } from "@courriel/ui/preferences";

import {
  declarationOf,
  functionAt,
  propertyAt,
  statementsOf,
} from "#/modules/mail/css-tokens.ts";
import { legacyColor } from "#/modules/mail/legacy-color.ts";

export interface MessageLook {
  readonly accent: keyof typeof ACCENT_DARK_SURFACE_COLOR;
  readonly scheme: ColorSchemeValue;
  readonly surface: "card" | "popover";
}

const USES = ["ground", "line", "text"] as const;

type Use = (typeof USES)[number];

const COLOR_FUNCTION =
  /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)$/iu;

const KEPT =
  /^(?:currentcolor|inherit|initial|revert|revert-layer|transparent|unset)$/iu;

const WHITE =
  /^(?:white|#f{3,4}|#f{6}|#f{8}|rgba?\(\s*255\s*,\s*255\s*,\s*255\s*(?:,\s*1\s*)?\))$/iu;

const SCHEME_QUERY = /\(\s*prefers-color-scheme\s*:\s*(?:dark|light)\s*\)/giu;

const DARK = {
  ground: "min(l, 0.81 - 0.62 * l) calc(c * min(1, 1.75 - 1.5 * l))",
  line: "max(0.35, min(l, 0.81 - 0.62 * l)) calc(c * min(1, 1.75 - 1.5 * l))",
  text: "max(l, 0.97 - 0.386 * l) c",
} as const satisfies Record<Use, string>;

const darkVariable = (name: string, use: Use) => `${name}--dark-${use}`;

// WARNING: each color starts with a space: CSS lets `solid#ccc` touch, and `solidlight-dark(` would be another function.
const darkenPart = (part: string, use: Use, surface: string) => {
  if (part.startsWith("--")) {
    return darkVariable(part, use);
  }

  if (KEPT.test(part) || !CSS.supports("color", part)) {
    return part;
  }

  const dark =
    use === "ground" && WHITE.test(part)
      ? surface
      : `oklch(from ${part} ${DARK[use]} h)`;

  return ` light-dark(${part}, ${dark})`;
};

const darken = (tokens: readonly string[], use: Use, surface: string) => {
  const parts: string[] = [];
  let index = 0;

  while (index < tokens.length) {
    const token = tokens[index] ?? "";

    const { size, text } =
      tokens[index + 1] === "(" && COLOR_FUNCTION.test(token)
        ? functionAt(tokens, index)
        : { size: 1, text: token };

    parts.push(darkenPart(text, use, surface));
    index += size;
  }

  return parts.join("");
};

const purposeOf = (property: string) => {
  if (/^(?:background(?:-color|-image)?|text-shadow)$/u.test(property)) {
    return "ground";
  }

  if (
    /^(?:border|outline|column-rule)(?!.*(?:image|radius|style|width))/u.test(
      property
    )
  ) {
    return "line";
  }

  return /(?:^|-)color$|^text-decoration$|-text-stroke$/u.test(property)
    ? "text"
    : null;
};

const darkenDeclaration = (
  name: string,
  value: readonly string[],
  surface: string
) => {
  if (name.startsWith("--")) {
    const variables = USES.map(
      (use) => `${darkVariable(name, use)}:${darken(value, use, surface)}`
    );

    return [...variables, `${name}:${value.join("")}`].join(";");
  }

  const use = purposeOf(name.toLowerCase());

  return `${name}:${use === null ? value.join("") : darken(value, use, surface)}`;
};

type Property = NonNullable<ReturnType<typeof propertyAt>>;

const darkenProperty = (
  { declarations, variable }: Property,
  surface: string
) =>
  USES.map((use) => {
    const twin = declarations.map(({ name, value }) => {
      switch (name.toLowerCase()) {
        case "syntax": {
          return 'syntax:"*"';
        }

        case "initial-value": {
          return `${name}:${darken(value, use, surface)}`;
        }

        default: {
          return `${name}:${value.join("")}`;
        }
      }
    });

    return `@property ${darkVariable(variable, use)}{${twin.join(";")}}`;
  }).join("");

const schemeAfterReset = (value: readonly string[], schemes: string) =>
  `;color-scheme:${schemes}${/!.*important/isu.test(value.join("")) ? "!important" : ""}`;

const adaptCss = (css: string, surface: string | null, schemes: string) =>
  statementsOf(css)
    .map((statement, index, statements) => {
      const declaration = declarationOf(statement);
      const property = propertyAt(statements, index);

      if (property !== null && surface !== null) {
        return `${darkenProperty(property, surface)}${statement.join("")}`;
      }

      if (declaration?.name.toLowerCase() === "color-scheme") {
        return declaration.end;
      }

      if (declaration?.name.toLowerCase() === "all") {
        return `all:${declaration.value.join("")}${schemeAfterReset(declaration.value, schemes)}${declaration.end}`;
      }

      return declaration === null || surface === null
        ? statement.join("")
        : `${darkenDeclaration(declaration.name, declaration.value, surface)}${declaration.end}`;
    })
    .join("");

const GROUNDS =
  ":is(body,table,colgroup,col,thead,tbody,tfoot,tr,td,th,marquee)";

const ATTRIBUTES = [
  [GROUNDS, "bgcolor", "", "background-color", "ground"],
  ["table", "bordercolor", "", "border-color", "line"],
  ["font", "color", "", "color", "text"],
  ["hr", "color", "", "border-color", "line"],
  ["hr", "color", "", "background-color", "line"],
  ["body", "text", "", "color", "text"],
  ["body", "link", " a:any-link", "color", "text"],
] as const;

const attributeRules = (page: Document, surface: string) =>
  ATTRIBUTES.flatMap(([element, attribute, target, property, use]) => {
    const values = Array.from(
      page.querySelectorAll(`${element}[${attribute}]`),
      (found) => found.getAttribute(attribute) ?? ""
    );

    return Array.from(new Set(values), (value) => {
      const color = legacyColor(value);

      return color === null
        ? ""
        : `:where(${element}[${attribute}="${CSS.escape(value)}"]${target}){${property}:${darken([color], use, surface)}}`;
    });
  });

const keepMatchable = (adapted: string, style: string) =>
  adapted === style ? style : `/*${style.replaceAll("*/", "* /")}*/${adapted}`;

const answerScheme = (query: string, scheme: ColorSchemeValue) =>
  scheme === "system"
    ? query
    : query.replaceAll(SCHEME_QUERY, (feature) =>
        feature.toLowerCase().includes(scheme)
          ? "(min-width: 0)"
          : "(max-width: 0)"
      );

/**
 * Draws the colors of a message for the Color scheme: in the dark, what is light behind its text darkens and dark text
 * lightens, each keeping its hue. A pale ground loses most of its tint, which would look strong once dark. Answers the style sheet that goes before the message's own.
 */
export const adaptColors = (
  page: Document,
  { accent, scheme, surface }: MessageLook
) => {
  const dark =
    scheme === "light" ? null : ACCENT_DARK_SURFACE_COLOR[accent][surface];

  const schemes = scheme === "system" ? "light dark" : scheme;

  for (const element of page.querySelectorAll("[media]")) {
    element.setAttribute(
      "media",
      answerScheme(element.getAttribute("media") ?? "", scheme)
    );
  }

  for (const element of page.querySelectorAll("style")) {
    element.textContent = adaptCss(
      answerScheme(element.textContent, scheme),
      dark,
      schemes
    );
  }

  for (const element of page.querySelectorAll("[style]")) {
    const style = element.getAttribute("style") ?? "";

    element.setAttribute(
      "style",
      keepMatchable(adaptCss(style, dark, schemes), style)
    );
  }

  return [
    `:root{color-scheme:${schemes};color:light-dark(#000,#f5f5f5)}`,
    ...(dark === null ? [] : attributeRules(page, dark)),
  ].join("");
};
