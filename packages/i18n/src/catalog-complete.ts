import type en from "../messages/en.json";
import type fr from "../messages/fr.json";

type MissingFrom<Catalog, Other> = Exclude<keyof Catalog, keyof Other>;

/**
 * `true` only when English and French have the same messages: one in a single catalog makes this a type error, which
 * `vp check` reports, before Paraglide would fall back to English at runtime. `catalog.test.ts` checks their
 * placeholders.
 */
type CatalogsMatch = [MissingFrom<typeof en, typeof fr>] extends [never]
  ? [MissingFrom<typeof fr, typeof en>] extends [never]
    ? true
    : MissingFrom<typeof fr, typeof en>
  : MissingFrom<typeof en, typeof fr>;

export const catalogsMatch: CatalogsMatch = true;
