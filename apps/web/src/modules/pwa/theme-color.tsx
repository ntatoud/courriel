import { ACCENT_BACKGROUND_COLOR } from "@courriel/brand/background-color";
import { usePreference } from "@courriel/ui/preferences";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

/**
 * The title bar's color, the page background of the accent and the Color scheme chosen, or of the device's under System. React puts these tags in `<head>`.
 */
export const ThemeColor = () => {
  const { accent, colorScheme } = usePreferences();
  const color = ACCENT_BACKGROUND_COLOR[usePreference(accent).value];
  const { value } = usePreference(colorScheme);

  if (value !== "system") {
    return <meta content={color[value]} name="theme-color" />;
  }

  return (
    <>
      <meta
        content={color.light}
        media="(prefers-color-scheme: light)"
        name="theme-color"
      />
      <meta
        content={color.dark}
        media="(prefers-color-scheme: dark)"
        name="theme-color"
      />
    </>
  );
};
