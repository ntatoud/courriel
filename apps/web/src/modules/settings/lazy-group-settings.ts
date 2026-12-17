import { lazy } from "react";

export const loadGroupSettings = async () => {
  const { GroupSettings } =
    await import("#/modules/settings/group-settings.tsx");

  return { default: GroupSettings };
};

/** Every page can open the settings, and few visits do: the mail shows without what they weigh. */
export const LazyGroupSettings = lazy(loadGroupSettings);
