import { Option, Schema } from "effect";
import { useSyncExternalStore } from "react";

import { labelFolder, labelOf } from "@courriel/contracts/mail/folder";
import {
  FilterProgress,
  MailFilter,
} from "@courriel/contracts/mail/mail-filter";

import { keptChanges } from "#/lib/kept-changes.ts";
import { folderAfter } from "#/modules/mail/label-folder.ts";

const KEY = "filters";
const changes = keptChanges("filterschange");

const Entry = Schema.Struct({
  email: Schema.String,
  filter: MailFilter,
  id: Schema.String,
});

const Kept = Schema.fromJsonString(Schema.Array(Entry));

export type KeptFilter = typeof Entry.Type;

const decode = Schema.decodeUnknownOption(Kept);
const encode = Schema.encodeSync(Kept);

const Progress = Schema.fromJsonString(FilterProgress);
const decodeProgress = Schema.decodeUnknownOption(Progress);
const encodeProgress = Schema.encodeSync(Progress);

const progressKey = (account: string) => `filter-progress:${account}`;

const read = () => localStorage.getItem(KEY);

const NONE: readonly KeptFilter[] = [];

const filtersIn = (kept: string | null) =>
  Option.getOrElse(decode(kept), () => NONE);

export const filtersOf = (account: string) =>
  filtersIn(read()).filter(({ email }) => email === account);

const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);

    return true;
  } catch {
    return false;
  }
};

export const filterProgress = (account: string) =>
  Option.getOrElse(
    decodeProgress(localStorage.getItem(progressKey(account))),
    () => ({ seen: [], since: new Date() })
  );

export const keepFilterProgress = (
  account: string,
  progress: typeof FilterProgress.Type
) => store(progressKey(account), encodeProgress(progress));

const keep = (filters: readonly KeptFilter[]) => {
  let isKept = true;

  if (filters.length === 0) {
    localStorage.removeItem(KEY);
  } else {
    isKept = store(KEY, encode(filters));
  }

  changes.announce();

  return isKept;
};

/** Keeps a filter on this device, in place of the one of its `id`; answers whether there was room for it. */
export const keepFilter = (kept: KeptFilter) => {
  const filters = filtersIn(read());

  // WARNING: without a start of its own, the first filter of an account would take up where a deleted one stopped.
  if (
    !filters.some(({ email }) => email === kept.email) &&
    !keepFilterProgress(kept.email, { seen: [], since: new Date() })
  ) {
    return false;
  }

  return keep(
    filters.some(({ id }) => id === kept.id)
      ? filters.map((filter) => (filter.id === kept.id ? kept : filter))
      : [...filters, kept]
  );
};

export const deleteFilter = (deleted: string) => {
  keep(filtersIn(read()).filter(({ id }) => id !== deleted));
};

export const forgetFilters = (account: string) => {
  keep(filtersIn(read()).filter(({ email }) => email !== account));
  localStorage.removeItem(progressKey(account));
};

export const refileFilters = (
  account: string,
  change: { readonly from: string; readonly to: string | null }
) => {
  keep(
    filtersIn(read()).flatMap((kept) => {
      if (kept.email !== account) {
        return [kept];
      }

      const label = labelOf(
        folderAfter(labelFolder(kept.filter.label), change)
      );

      return label === null
        ? []
        : [{ ...kept, filter: { ...kept.filter, label } }];
    })
  );
};

export const useFilters = (account: string) =>
  filtersIn(useSyncExternalStore(changes.subscribe, read, () => null)).filter(
    ({ email }) => email === account
  );
