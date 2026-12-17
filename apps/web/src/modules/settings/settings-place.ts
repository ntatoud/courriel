import { Effect, Schema } from "effect";

import {
  SETTINGS_GROUPS,
  shownGroups,
} from "#/modules/settings/settings-groups.ts";

const Place = Schema.Literals(["groups", ...SETTINGS_GROUPS]).pipe(
  Schema.catchDecoding(() => Effect.succeedSome("account" as const))
);

/** A group, or `groups`: their list, the first screen of a phone, which a wide one shows beside the first group. */
export type SettingsPlace = typeof Place.Type;

const decodePlace = Schema.decodeUnknownSync(Place);

/** In the address of every page: the settings open over it, and where. */
export const SettingsSearch = Schema.Struct({
  settings: Schema.optionalKey(Place),
});

type Search = typeof SettingsSearch.Type;

export const placeOf = (hash: string) =>
  hash === "" ? "groups" : decodePlace(hash);

/** The search of a page that takes the place of another: the settings stay open over it. */
export const keepSettings = ({ settings }: Search) =>
  settings === undefined ? {} : { settings };

export const withoutSettings = <S extends Search>({
  settings: _,
  ...search
}: S) => search;

export const groupAt = (place: SettingsPlace, isMobile: boolean) => {
  if (place === "groups") {
    return isMobile ? null : "account";
  }

  return shownGroups().includes(place) ? place : "account";
};
