import { CATEGORIES } from "@courriel/contracts/mail/category";
import { usePreference } from "@courriel/ui/preferences";

import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";

export const useGrouped = () => {
  const { categories } = usePreferences();

  const shown = {
    forums: usePreference(categories.forums).value,
    promotions: usePreference(categories.promotions).value,
    social: usePreference(categories.social).value,
    updates: usePreference(categories.updates).value,
  };

  return CATEGORIES.filter((category) => shown[category] === "on");
};
