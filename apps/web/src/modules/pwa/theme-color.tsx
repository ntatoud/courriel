import { BACKGROUND_COLOR } from "@courriel/brand/background-color";
import { usePreference } from "@courriel/ui/preferences";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

/**
 * The title bar's color, the page background of the Color scheme chosen, or of the device's under System. React puts these tags in `<head>`.
 */
export const ThemeColor = () => {
  const { colorScheme } = usePreferences();
  const { value } = usePreference(colorScheme);

  if (value !== "system") {
    return <meta content={BACKGROUND_COLOR[value]} name="theme-color" />;
  }

  return (
    <>
      <meta
        content={BACKGROUND_COLOR.light}
        media="(prefers-color-scheme: light)"
        name="theme-color"
      />
      <meta
        content={BACKGROUND_COLOR.dark}
        media="(prefers-color-scheme: dark)"
        name="theme-color"
      />
    </>
  );
};
