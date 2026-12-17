/**
 * `--background` of `theme.css`, light and dark, in sRGB: for what paints
 * before any CSS loads, or outside the page.
 */
export const BACKGROUND_COLOR = { dark: "#0a0a0a", light: "#fafafa" } as const;

export const ACCENT_BACKGROUND_COLOR = {
  blue: { dark: "#090c11", light: "#f5f9ff" },
  green: { dark: "#080e0a", light: "#f3fbf5" },
  neutral: BACKGROUND_COLOR,
  orange: { dark: "#100b07", light: "#fff6f3" },
  rose: { dark: "#110a0b", light: "#fff6f7" },
  violet: { dark: "#0c0b11", light: "#f8f7ff" },
} as const;
