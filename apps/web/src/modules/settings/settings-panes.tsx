import { RiArrowLeftLine, RiCloseLine } from "@remixicon/react";
import { Suspense } from "react";

import { m } from "@courriel/i18n/messages";
import { Button, buttonVariants } from "@courriel/ui/button";
import { DialogClose, DialogTitle } from "@courriel/ui/dialog";
import { Skeleton } from "@courriel/ui/skeleton";
import { useIsMobile } from "@courriel/ui/use-mobile";

import { OfflineBanner } from "#/modules/offline/offline-banner.tsx";
import { InstallAppButton } from "#/modules/pwa/install-app-button.tsx";
import { LazyGroupSettings } from "#/modules/settings/lazy-group-settings.ts";
import { SettingsGroup } from "#/modules/settings/settings-group.tsx";
import { shownGroups } from "#/modules/settings/settings-groups.ts";
import { SettingsLink } from "#/modules/settings/settings-link.tsx";
import { SettingsNav } from "#/modules/settings/settings-nav.tsx";
import { groupAt } from "#/modules/settings/settings-place.ts";
import type { SettingsPlace } from "#/modules/settings/settings-place.ts";
import { useFocusOnPane } from "#/modules/settings/use-focus-on-pane.ts";

export const SettingsPanes = ({ place }: { readonly place: SettingsPlace }) => {
  const isMobile = useIsMobile();
  const open = groupAt(place, isMobile);
  const isGroupAlone = isMobile && open !== null;
  const panes = useFocusOnPane(open);

  return (
    <>
      <div className="window-drag-in-modal max-md:pl-window-buttons-4 flex h-14 shrink-0 items-center gap-2 border-b pr-3 md:pl-6">
        {isGroupAlone ? (
          <SettingsLink
            aria-label={m.settings_back_to_groups()}
            className={buttonVariants({
              className: "-ml-2",
              size: "icon",
              variant: "ghost",
            })}
            isInside
          >
            <RiArrowLeftLine aria-hidden />
          </SettingsLink>
        ) : null}
        <div className="min-w-0 flex-1 truncate">
          <DialogTitle size="lg">{m.settings_title()}</DialogTitle>
        </div>
        {isGroupAlone ? null : <InstallAppButton />}
        <DialogClose
          aria-label={m.ui_close()}
          render={<Button size="icon" variant="ghost" />}
        >
          <RiCloseLine aria-hidden />
        </DialogClose>
      </div>
      <div className="flex min-h-0 flex-1" ref={panes}>
        {isGroupAlone ? null : (
          <div className="bg-sidebar text-sidebar-foreground border-sidebar-border shrink-0 overflow-y-auto p-2 max-md:flex-1 md:w-52 md:border-r">
            <SettingsNav open={open} />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col" hidden={open === null}>
          <div className="-mb-4 flex flex-col pt-4 empty:hidden">
            <OfflineBanner />
          </div>
          {shownGroups().map((id) => (
            <SettingsGroup id={id} isOpen={id === open} key={id}>
              <Suspense
                fallback={
                  <Skeleton
                    aria-label={m.settings_loading()}
                    className="h-48"
                  />
                }
              >
                <LazyGroupSettings id={id} />
              </Suspense>
            </SettingsGroup>
          ))}
        </div>
      </div>
    </>
  );
};
