import { m } from "@courriel/i18n/messages";

import { loadedApart } from "#/modules/app/loaded-apart.tsx";

/** Every page can open the settings, and few visits do: the mail shows without what they weigh. */
export const { Part: GroupSettingsPart, load: loadGroupSettings } = loadedApart(
  async () => {
    const { GroupSettings } =
      await import("#/modules/settings/group-settings.tsx");

    return GroupSettings;
  },
  {
    messages: {
      loadFailed: m.settings_load_failed,
      loading: m.settings_loading,
    },
    retryClassName: "px-5 py-4",
  }
);
