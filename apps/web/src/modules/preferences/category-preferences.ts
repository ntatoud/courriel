import type { Category } from "@courriel/contracts/mail/category";
import {
  createCookieStorage,
  createPreference,
} from "@courriel/ui/preferences";

const createCategoryPreference = (
  cookie: string | null,
  category: Category,
  defaultValue: "off" | "on"
) =>
  createPreference({
    attribute: `data-group-${category}`,
    defaultValue,
    storage: createCookieStorage(`group-${category}`, { cookie }),
    values: ["on", "off"],
  });

/** Whether the inbox sets each category apart: not the updates until asked, since they hold receipts and deliveries. */
export const createCategoryPreferences = (cookie: string | null) =>
  ({
    forums: createCategoryPreference(cookie, "forums", "on"),
    promotions: createCategoryPreference(cookie, "promotions", "on"),
    social: createCategoryPreference(cookie, "social", "on"),
    updates: createCategoryPreference(cookie, "updates", "off"),
  }) satisfies Readonly<
    Record<Category, ReturnType<typeof createCategoryPreference>>
  >;
