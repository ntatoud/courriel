import { Link } from "@tanstack/react-router";
import type { ComponentProps } from "react";

import type { SettingsPlace } from "#/modules/settings/settings-place.ts";

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** This entry is the page of the one before, with the settings over it: going back closes them. */
    readonly isSettingsOverPrevious?: boolean;
  }
}

/** Opens the settings over the page it is on; one `isInside` them goes to another `place`, in the same entry of the history. */
export const SettingsLink = ({
  isInside = false,
  place = "groups",
  ...props
}: Omit<ComponentProps<"a">, "href"> & {
  readonly isInside?: boolean;
  readonly place?: SettingsPlace;
}) => (
  // WARNING: without `unsafeRelative`, a page no route matches would count as `/`, and lead to the inbox.
  <Link
    {...props}
    replace={isInside}
    resetScroll={false}
    search={(search) => ({ ...search, settings: place })}
    state={isInside ? true : { isSettingsOverPrevious: true }}
    to="."
    unsafeRelative="path"
  />
);
