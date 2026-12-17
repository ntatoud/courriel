import { Array as Arr, Option, pipe } from "effect";
import { useSyncExternalStore } from "react";

import { SETTINGS_GROUPS } from "#/modules/settings/settings-groups.ts";
import type { SettingsGroupId } from "#/modules/settings/settings-groups.ts";

const EVENTS = ["hashchange", "resize", "scroll"] as const;

const subscribe = (onChange: () => void) => {
  for (const event of EVENTS) {
    globalThis.addEventListener(event, onChange, { passive: true });
  }

  return () => {
    for (const event of EVENTS) {
      globalThis.removeEventListener(event, onChange);
    }
  };
};

const topOf = (id: SettingsGroupId) =>
  document.querySelector(`#${id}`)?.getBoundingClientRect().top ?? Infinity;

const readingLine = () => {
  const { innerHeight, scrollY } = globalThis;
  const scrollable = document.documentElement.scrollHeight - innerHeight;

  return scrollable > 0 ? (scrollY / scrollable) * innerHeight : 0;
};

const groupInView = () => {
  const linked = SETTINGS_GROUPS.find(
    (id) => `#${id}` === globalThis.location.hash
  );

  if (linked !== undefined) {
    const top = topOf(linked);

    if (top >= 0 && top < globalThis.innerHeight) {
      return linked;
    }
  }

  const line = readingLine();

  return pipe(
    SETTINGS_GROUPS,
    Arr.findLast((id) => topOf(id) <= line),
    Option.getOrElse(() => "account" as const)
  );
};

/**
 * The group the User reads. A short page cannot scroll its last groups to the top, so the line it reads goes down the
 * window as the page scrolls, and a group whose link was followed stays the one while its title is on screen.
 */
export const useGroupInView = () =>
  useSyncExternalStore(subscribe, groupInView);
