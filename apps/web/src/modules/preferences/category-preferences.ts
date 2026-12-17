import type { Category } from "@courriel/contracts/mail/category";

import { createSwitchPreference } from "#/modules/preferences/switch-preferences.ts";

/** Whether the inbox sets each category apart: not the updates until asked, since they hold receipts and deliveries. */
export const createCategoryPreferences = (cookie: string | null) =>
  ({
    forums: createSwitchPreference(cookie, "group-forums", "on"),
    promotions: createSwitchPreference(cookie, "group-promotions", "on"),
    social: createSwitchPreference(cookie, "group-social", "on"),
    updates: createSwitchPreference(cookie, "group-updates", "off"),
  }) satisfies Readonly<
    Record<Category, ReturnType<typeof createSwitchPreference>>
  >;
