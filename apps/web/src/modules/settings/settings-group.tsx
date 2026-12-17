import { useId } from "react";
import type { ReactNode } from "react";

import { SettingsCard } from "@courriel/ui/settings-card";

import { GROUP_TITLES } from "#/modules/settings/settings-groups.ts";
import type { SettingsGroupId } from "#/modules/settings/settings-groups.ts";

export const SettingsGroup = ({
  children,
  id,
}: {
  readonly children: ReactNode;
  readonly id: SettingsGroupId;
}) => {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="scroll-mt-safe-24 flex flex-col gap-3"
      id={id}
    >
      <h2 className="font-heading text-lg font-semibold" id={titleId}>
        {GROUP_TITLES[id]()}
      </h2>
      <SettingsCard>{children}</SettingsCard>
    </section>
  );
};
