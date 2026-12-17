import { ACCENT_DARK_SURFACE_COLOR } from "@courriel/brand/background-color";
import type { ColorSchemeValue } from "@courriel/ui/preferences";

import { legacyColor } from "#/modules/mail/legacy-color.ts";

export interface MessageLook {
  readonly accent: keyof typeof ACCENT_DARK_SURFACE_COLOR;
  readonly scheme: ColorSchemeValue;
  readonly surface: "card" | "popover";
}

type Use = "ground" | "line" | "text";

const STRING = String.raw`"(?:[^"\\\n]|\\[^])*"|'(?:[^'\\\n]|\\[^])*'`;

const ESCAPE = String.raw`\\[^]`;

const BARE_URL = String.raw`url\(\s*(?:[^"'\s()\\]|${ESCAPE})(?:[^)\\]|${ESCAPE})*(?:\)|$)`;

const inParentheses = (inner: string) =>
  String.raw`\((?:${STRING}|${BARE_URL}|${ESCAPE}|[^()"'\\]${inner})*\)`;

const PARENTHESES = inParentheses(
  `|${inParentheses(`|${inParentheses(`|${inParentheses("")}`)}`)}`
);

const COMMENT = new RegExp(
  String.raw`(?<other>${STRING}|${BARE_URL}|${ESCAPE})|/\*[^]*?(?:\*/|$)`,
  "giu"
);

const DECLARATION = new RegExp(
  String.raw`(?<=^|[;{}])(?<before>(?:\s|/\*\*/)*)(?<name>--[^\s:;{}()]+|-?[a-z-]+)(?:\s|/\*\*/)*:(?<value>(?:${STRING}|${BARE_URL}|${PARENTHESES}|${ESCAPE}|[^;{}"'()\\])*)(?=[;}]|$)`,
  "giu"
);

const VARIABLE = /^var\(\s*--[^\s,()]+$/iu;

const COLOR_PART = new RegExp(
  String.raw`${STRING}|${BARE_URL}|url${PARENTHESES}|var\(\s*--[^\s,()]+|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)${PARENTHESES}|#[\da-f]+|[a-z-]+`,
  "giu"
);

const KEPT =
  /^(?:currentcolor|inherit|initial|revert|revert-layer|transparent|unset)$/iu;

const WHITE =
  /^(?:white|#f{3,4}|#f{6}|#f{8}|rgba?\(\s*255\s*,\s*255\s*,\s*255\s*(?:,\s*1\s*)?\))$/iu;

const SCHEME_QUERY = /\(\s*prefers-color-scheme\s*:\s*(?:dark|light)\s*\)/giu;

const DARK = {
  ground: "min(l, 0.81 - 0.62 * l)",
  line: "max(0.35, min(l, 0.81 - 0.62 * l))",
  text: "max(l, 0.97 - 0.386 * l)",
} as const satisfies Record<Use, string>;

const darkVariable = (name: string, use: Use) => `${name}--dark-${use}`;

const darken = (value: string, use: Use, surface: string) =>
  value.replaceAll(COLOR_PART, (part) => {
    if (VARIABLE.test(part)) {
      return darkVariable(part, use);
    }

    if (KEPT.test(part) || !CSS.supports("color", part)) {
      return part;
    }

    const dark =
      use === "ground" && WHITE.test(part)
        ? surface
        : `oklch(from ${part} ${DARK[use]} c h)`;

    return `light-dark(${part}, ${dark})`;
  });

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

const darkenDeclaration = (name: string, value: string, surface: string) => {
  if (name.startsWith("--")) {
    const variables = (["ground", "line", "text"] as const).map(
      (use) => `${darkVariable(name, use)}:${darken(value, use, surface)}`
    );

    return [`${name}:${value}`, ...variables].join(";");
  }

  const use = purposeOf(name.toLowerCase());

  return `${name}:${use === null ? value : darken(value, use, surface)}`;
};

const adaptCss = (css: string, surface: string | null) =>
  css
    .replaceAll(COMMENT, (_, other?: string) => other ?? "/**/")
    .replaceAll(
      DECLARATION,
      (declaration, before: string, name: string, value: string) => {
        if (name.toLowerCase() === "color-scheme") {
          return before;
        }

        return surface === null
          ? declaration
          : `${before}${darkenDeclaration(name, value, surface)}`;
      }
    );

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
        : `:where(${element}[${attribute}="${CSS.escape(value)}"]${target}){${property}:${darken(color, use, surface)}}`;
    });
  });

const keepMatchable = (adapted: string, style: string) =>
  adapted === style ? style : `${adapted}/*${style.replaceAll("*/", "* /")}*/`;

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
 * lightens, each keeping its hue. Answers the style sheet that goes before the message's own.
 */
export const adaptColors = (
  page: Document,
  { accent, scheme, surface }: MessageLook
) => {
  const dark =
    scheme === "light" ? null : ACCENT_DARK_SURFACE_COLOR[accent][surface];

  for (const element of page.querySelectorAll("[media]")) {
    element.setAttribute(
      "media",
      answerScheme(element.getAttribute("media") ?? "", scheme)
    );
  }

  for (const element of page.querySelectorAll("style")) {
    element.textContent = adaptCss(
      answerScheme(element.textContent, scheme),
      dark
    );
  }

  for (const element of page.querySelectorAll("[style]")) {
    const style = element.getAttribute("style") ?? "";

    element.setAttribute("style", keepMatchable(adaptCss(style, dark), style));
  }

  return [
    `:root{color-scheme:${scheme === "system" ? "light dark" : scheme};color:light-dark(#000,#f5f5f5)}`,
    ...(dark === null ? [] : attributeRules(page, dark)),
  ].join("");
};
