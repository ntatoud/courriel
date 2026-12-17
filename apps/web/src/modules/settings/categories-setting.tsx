import type { Category } from "@courriel/contracts/mail/category";
import { CATEGORIES } from "@courriel/contracts/mail/category";
import { m } from "@courriel/i18n/messages";

import { PreferenceSwitch } from "#/modules/preferences/preference-switch.tsx";
import { usePreferences } from "#/modules/preferences/preferences-provider.tsx";
import { SettingsRow } from "#/modules/settings/settings-row.tsx";

const WORDS: Readonly<
  Record<
    Category,
    { readonly description: () => string; readonly label: () => string }
  >
> = {
  forums: {
    description: m.categories_forums_description,
    label: m.categories_forums_label,
  },
  promotions: {
    description: m.categories_promotions_description,
    label: m.categories_promotions_label,
  },
  social: {
    description: m.categories_social_description,
    label: m.categories_social_label,
  },
  updates: {
    description: m.categories_updates_description,
    label: m.categories_updates_label,
  },
};

export const CategoriesSetting = () => {
  const { categories } = usePreferences();

  return CATEGORIES.map((category) => (
    <SettingsRow
      description={WORDS[category].description()}
      key={category}
      label={WORDS[category].label()}
    >
      <PreferenceSwitch preference={categories[category]} />
    </SettingsRow>
  ));
};
