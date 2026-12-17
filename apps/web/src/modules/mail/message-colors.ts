import { ACCENT_DARK_CARD_COLOR } from "@courriel/brand/background-color";
import type { ColorSchemeValue } from "@courriel/ui/preferences";

export interface MessageLook {
  readonly accent: keyof typeof ACCENT_DARK_CARD_COLOR;
  readonly scheme: ColorSchemeValue;
}

type Darken = (color: string) => string;

const WHITE = /^(?:white|#f{3,8}|rgb\(255, 255, 255\))$/iu;

const KEPT =
  /^(?:|auto|currentcolor|inherit|initial|none|revert|revert-layer|transparent|unset)$/iu;

const COLORS_OF_BACKGROUND =
  /var\([^()]*\)|url\((?:"[^"]*"|'[^']*'|[^)]*)\)|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|#[\da-f]+|[a-z-]+/giu;

const LEGACY_COLOR = /^(?:#?[\da-f]{3,8}|[a-z]+)$/iu;

const SCHEME_QUERY = /\(\s*prefers-color-scheme\s*:\s*(?:dark|light)\s*\)/giu;

const inTheDark = (color: string, dark: string) =>
  KEPT.test(color) ? color : `light-dark(${color}, ${dark})`;

const text: Darken = (color) =>
  inTheDark(color, `oklch(from ${color} max(l, 0.97 - 0.386 * l) c h)`);

const line: Darken = (color) =>
  inTheDark(
    color,
    `oklch(from ${color} max(0.35, min(l, 0.81 - 0.62 * l)) c h)`
  );

const groundOver = (card: string) => (color: string) =>
  inTheDark(
    color,
    WHITE.test(color)
      ? card
      : `oklch(from ${color} min(l, 0.81 - 0.62 * l) c h)`
  );

const darkenBackground = (background: string, ground: Darken) =>
  background.replaceAll(COLORS_OF_BACKGROUND, (part) =>
    !part.startsWith("url(") && CSS.supports("color", part)
      ? ground(part)
      : part
  );

const darkenOf = (property: string, ground: Darken) => {
  if (property === "background-image") {
    return (image: string) => darkenBackground(image, ground);
  }

  if (property === "background-color") {
    return ground;
  }

  if (/^(?:border|outline|column-rule)-.*color$/u.test(property)) {
    return line;
  }

  return /(?:^|-)color$/u.test(property) && !property.startsWith("--")
    ? text
    : (color: string) => color;
};

const darkenStyle = (style: CSSStyleDeclaration, ground: Darken) => {
  // WARNING: a shorthand with a variable in it leaves its longhands empty: only the shorthand has the color.
  const hasVariable =
    style.getPropertyValue("background-color") === "" &&
    style.getPropertyValue("background") !== "";

  if (hasVariable) {
    style.setProperty(
      "background",
      darkenBackground(style.getPropertyValue("background"), ground),
      style.getPropertyPriority("background")
    );
  }

  for (const property of style) {
    const color = style.getPropertyValue(property);
    const dark = darkenOf(property, ground)(color);

    if (dark !== color) {
      style.setProperty(property, dark, style.getPropertyPriority(property));
    }
  }
};

const darkenRules = (rules: CSSRuleList, ground: Darken) => {
  for (const rule of rules) {
    if ("style" in rule && rule.style instanceof CSSStyleDeclaration) {
      darkenStyle(rule.style, ground);
    }

    if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) {
      darkenRules(rule.cssRules, ground);
    }
  }
};

const darkenSheet = (css: string, ground: Darken) => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  darkenRules(sheet.cssRules, ground);

  return Array.from(sheet.cssRules, ({ cssText }) => cssText)
    .join("\n")
    .replaceAll("</", String.raw`<\/`);
};

const legacyColor = (value: string) =>
  [value, `#${value}`].find(
    (color) => LEGACY_COLOR.test(value) && CSS.supports("color", color)
  );

const attributeRules = (page: Document, ground: Darken) =>
  (
    [
      ["bgcolor", "", "background-color", ground],
      ["color", "", "color", text],
      ["text", "", "color", text],
      ["link", " a:any-link", "color", text],
    ] as const
  ).flatMap(([attribute, inside, property, darken]) =>
    Array.from(
      new Set(
        Array.from(
          page.querySelectorAll(`[${attribute}]`),
          (element) => element.getAttribute(attribute) ?? ""
        )
      ),
      (value) => {
        const color = legacyColor(value);

        return color === undefined
          ? ""
          : `:where([${attribute}="${value}"]${inside}){${property}:${darken(color)}}`;
      }
    )
  );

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
  { accent, scheme }: MessageLook
) => {
  const ground = groundOver(ACCENT_DARK_CARD_COLOR[accent]);

  for (const element of page.querySelectorAll("[media]")) {
    element.setAttribute(
      "media",
      answerScheme(element.getAttribute("media") ?? "", scheme)
    );
  }

  for (const element of page.querySelectorAll("style")) {
    const css = answerScheme(element.textContent, scheme);
    element.textContent = scheme === "light" ? css : darkenSheet(css, ground);
  }

  const root = `:root{color-scheme:${scheme === "system" ? "light dark" : scheme}!important;color:light-dark(#000,#f5f5f5)}`;

  if (scheme === "light") {
    return root;
  }

  for (const { style } of page.querySelectorAll<HTMLElement>("[style]")) {
    darkenStyle(style, ground);
  }

  return [root, ...attributeRules(page, ground)].join("");
};
