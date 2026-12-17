import type { Category } from "@courriel/contracts/mail/category";
import { CATEGORIES } from "@courriel/contracts/mail/category";
import { m } from "@courriel/i18n/messages";
import { usePreference } from "@courriel/ui/preferences";
import { Switch } from "@courriel/ui/switch";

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

const CategorySwitch = ({ category }: { readonly category: Category }) => {
  const preference = usePreferences().categories[category];
  const { value } = usePreference(preference);

  return (
    <Switch
      checked={value === "on"}
      onCheckedChange={(isOn) => {
        preference.set(isOn ? "on" : "off");
      }}
    />
  );
};

export const CategoriesSetting = () =>
  CATEGORIES.map((category) => (
    <SettingsRow
      description={WORDS[category].description()}
      key={category}
      label={WORDS[category].label()}
    >
      <CategorySwitch category={category} />
    </SettingsRow>
  ));
