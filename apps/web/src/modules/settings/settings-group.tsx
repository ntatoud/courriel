import { useId } from "react";
import type { ReactNode } from "react";

import { SettingsCard } from "@courriel/ui/settings-card";

import { GROUP_TITLES } from "#/modules/settings/settings-groups.ts";
import type { SettingsGroupId } from "#/modules/settings/settings-groups.ts";

/** A group of settings, which scrolls alone. One that is not open stays, hidden, with what is typed in it and not saved. */
export const SettingsGroup = ({
  children,
  id,
  isOpen,
}: {
  readonly children: ReactNode;
  readonly id: SettingsGroupId;
  readonly isOpen: boolean;
}) => {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4 md:p-6"
      hidden={!isOpen}
    >
      <h2
        className="font-heading text-lg font-semibold outline-none"
        id={titleId}
        tabIndex={-1}
      >
        {GROUP_TITLES[id]()}
      </h2>
      <SettingsCard>{children}</SettingsCard>
    </section>
  );
};
