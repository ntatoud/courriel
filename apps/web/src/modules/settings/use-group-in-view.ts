import { Array as Arr, Option, pipe } from "effect";
import { useSyncExternalStore } from "react";

import { SETTINGS_GROUPS } from "#/modules/settings/settings-groups.ts";
import type { SettingsGroupId } from "#/modules/settings/settings-groups.ts";

const SETTLING_PX = 40;

let hasLeftLink = false;

const elementOf = (id: SettingsGroupId) => document.querySelector(`#${id}`);

const linkedGroup = () =>
  SETTINGS_GROUPS.find((id) => `#${id}` === globalThis.location.hash);

const scrollable = () =>
  Math.max(document.documentElement.scrollHeight - globalThis.innerHeight, 0);

const isAwayFromLink = () => {
  const linked = linkedGroup();
  const element = linked === undefined ? null : elementOf(linked);

  if (element === null) {
    return false;
  }

  const { scrollY } = globalThis;

  const margin = Number(
    getComputedStyle(element).scrollMarginTop.replace("px", "")
  );

  const top = scrollY + element.getBoundingClientRect().top - margin;
  const landing = Math.min(Math.max(top, 0), scrollable());

  return Math.abs(scrollY - landing) > SETTLING_PX;
};

const subscribe = (onChange: () => void) => {
  const onFollow = () => {
    hasLeftLink = false;
    onChange();
  };

  const onScroll = () => {
    hasLeftLink ||= isAwayFromLink();
    onChange();
  };

  globalThis.addEventListener("popstate", onFollow);
  globalThis.addEventListener("resize", onChange);
  globalThis.addEventListener("scroll", onScroll, { passive: true });

  return () => {
    globalThis.removeEventListener("popstate", onFollow);
    globalThis.removeEventListener("resize", onChange);
    globalThis.removeEventListener("scroll", onScroll);
  };
};

const groupRead = () => {
  const { innerHeight, scrollY } = globalThis;
  const end = scrollable();
  const line = end > 0 ? (scrollY / end) * innerHeight : 0;

  return pipe(
    SETTINGS_GROUPS,
    Arr.findLast(
      (id) => (elementOf(id)?.getBoundingClientRect().top ?? Infinity) <= line
    ),
    Option.getOrElse(() => "account" as const)
  );
};

const groupInView = () =>
  (hasLeftLink ? undefined : linkedGroup()) ?? groupRead();

/**
 * The group the User reads. A short page cannot scroll its last groups to the top, so the line it reads goes down the
 * window as the page scrolls, and a group whose link was followed is the one until the User scrolls away from it.
 */
export const useGroupInView = () =>
  useSyncExternalStore(subscribe, groupInView);
