import type { QueryClient } from "@tanstack/react-query";
import { Array as Arr } from "effect";

import {
  Folder,
  folderOrder,
  labelFolder,
  labelOf,
} from "@courriel/contracts/mail/folder";

const LONGEST_LAG_MS = 300_000;

interface Expected {
  readonly isListed: boolean;
  readonly isChangedAgain: boolean;
  readonly until: number;
}

const expectedOf = new WeakMap<
  QueryClient,
  Map<string, Map<string, Expected>>
>();

const expectedIn = (queryClient: QueryClient, account: string) => {
  const accounts =
    expectedOf.get(queryClient) ?? new Map<string, Map<string, Expected>>();

  const expected = accounts.get(account) ?? new Map<string, Expected>();

  expectedOf.set(queryClient, accounts.set(account, expected));

  return expected;
};

export const emptyLabel = (name: string) =>
  Folder.make({
    id: labelFolder(name),
    name,
    role: null,
    total: 0,
    unread: 0,
  });

/** Holds the labels of `account` to the change that took its folders from `before` to `after`. */
export const expectLabels = (
  queryClient: QueryClient,
  account: string,
  {
    after,
    before,
  }: { readonly after: readonly Folder[]; readonly before: readonly Folder[] }
) => {
  const expected = expectedIn(queryClient, account);
  const had = new Set(before.map(({ id }) => id));
  const has = new Set(after.map(({ id }) => id));

  for (const id of new Set([...had, ...has])) {
    if (had.has(id) !== has.has(id)) {
      expected.set(id, {
        isChangedAgain: expected.has(id),
        isListed: has.has(id),
        until: Date.now() + LONGEST_LAG_MS,
      });
    }
  }
};

/** The folders Gmail `listed`, with the labels the User changed as they left them until a listing agrees. */
export const withExpectedLabels = (
  queryClient: QueryClient,
  account: string,
  {
    listed,
    shown,
  }: { readonly listed: readonly Folder[]; readonly shown: readonly Folder[] }
) => {
  const expected = expectedIn(queryClient, account);
  const folders = new Map(listed.map((folder) => [folder.id, folder]));
  const before = new Map(shown.map((folder) => [folder.id, folder]));

  for (const [id, { isListed, isChangedAgain, until }] of expected) {
    const isAgreed = folders.has(id) === isListed;

    // WARNING: a listing that agrees with a label changed twice may be from before both: the next one would undo it.
    if (until < Date.now() || (isAgreed && !isChangedAgain)) {
      expected.delete(id);
    } else if (!isListed) {
      folders.delete(id);
    } else if (!isAgreed) {
      folders.set(id, before.get(id) ?? emptyLabel(labelOf(id) ?? id));
    }
  }

  return Arr.sort(folders.values(), folderOrder);
};
