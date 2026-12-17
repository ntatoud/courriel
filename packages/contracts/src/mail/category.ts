/** What Gmail sorts the automatic mail of the inbox into; the rest is mail from people. */
export const CATEGORIES = [
  "promotions",
  "social",
  "updates",
  "forums",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const categoryFolder = (category: Category) =>
  `category:${category}` as const;

export const categoryOf = (folder: string) =>
  CATEGORIES.find((category) => categoryFolder(category) === folder) ?? null;
