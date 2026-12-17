/**
 * `--background` of `theme.css`, light and dark, in sRGB: for what paints
 * before any CSS loads, or outside the page.
 */
export const BACKGROUND_COLOR = { dark: "#0a0a0a", light: "#fafafa" } as const;

export const ACCENT_BACKGROUND_COLOR = {
  blue: { dark: "#080e15", light: "#f1f7ff" },
  green: { dark: "#07100a", light: "#f0faf3" },
  neutral: BACKGROUND_COLOR,
  orange: { dark: "#130b06", light: "#fff4ef" },
  rose: { dark: "#140a0c", light: "#fff3f5" },
  violet: { dark: "#0e0c14", light: "#f7f5ff" },
} as const;

/** `--card` of `theme.css` in the dark, in sRGB: for a page inside the page, which can't read the theme. */
export const ACCENT_DARK_CARD_COLOR = {
  blue: "#101822",
  green: "#0e1a12",
  neutral: "#141414",
  orange: "#1f150c",
  rose: "#211316",
  violet: "#181521",
} as const;
