import { m } from "@courriel/i18n/messages";

import {
  GROUP_TITLES,
  SETTINGS_GROUPS,
} from "#/modules/settings/settings-groups.ts";
import { useGroupInView } from "#/modules/settings/use-group-in-view.ts";

/** Plain links, not the router's: the browser then moves the focus to the group too, and the router marks no link as the page. */
export const SettingsNav = ({ className }: { readonly className: string }) => {
  const inView = useGroupInView();

  return (
    <nav aria-label={m.settings_groups()} className={className}>
      <ul className="flex flex-col gap-0.5">
        {SETTINGS_GROUPS.map((id) => (
          <li key={id}>
            <a
              aria-current={id === inView ? "true" : undefined}
              className="hover:bg-row-hover focus-visible:ring-ring/50 aria-[current=true]:bg-accent aria-[current=true]:text-accent-foreground text-muted-foreground flex h-8 items-center rounded-md px-3 text-sm outline-none focus-visible:ring-3 pointer-coarse:h-11"
              href={`#${id}`}
            >
              {GROUP_TITLES[id]()}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
};
