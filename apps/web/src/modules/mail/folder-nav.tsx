import { RiKeyboardLine, RiSettings3Line } from "@remixicon/react";
import { Link } from "@tanstack/react-router";

import { Logo } from "@courriel/brand/logo";
import type { Folder } from "@courriel/contracts/mail/folder";
import { m } from "@courriel/i18n/messages";
import { Button, buttonVariants } from "@courriel/ui/button";
import {
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarRail,
  SidebarTooltip,
  SidebarTrigger,
  useSidebar,
} from "@courriel/ui/sidebar";
import { Skeleton } from "@courriel/ui/skeleton";

import { QueryStates } from "#/modules/app/query-states.tsx";
import { ComposeButton } from "#/modules/compose/compose-button.tsx";
import { FolderLink } from "#/modules/mail/folder-link.tsx";
import { LabelsNav } from "#/modules/mail/labels-nav.tsx";
import { foldersQuery } from "#/modules/mail/mail-queries.ts";

const ROWS = ["one", "two", "three", "four", "five", "six"] as const;

const FoldersSkeleton = () => (
  <div aria-hidden="true" className="flex flex-col gap-2 px-1">
    {ROWS.map((row) => (
      <Skeleton className="h-7" key={row} />
    ))}
  </div>
);

const Folders = ({
  folder: shown,
  folders,
}: {
  readonly folder: string;
  readonly folders: readonly Folder[];
}) => {
  const labels = folders.filter(({ role }) => role === null);

  return (
    <>
      <SidebarMenu>
        {folders.map((folder) =>
          folder.role === null ? null : (
            <SidebarMenuItem key={folder.id}>
              <FolderLink folder={folder} />
            </SidebarMenuItem>
          )
        )}
      </SidebarMenu>
      <LabelsNav folder={shown} labels={labels} />
    </>
  );
};

export const FolderNav = ({
  email,
  folder,
  onHelp,
}: {
  readonly email: string;
  readonly folder: string;
  readonly onHelp: () => void;
}) => {
  const { isMobile, setOpenMobile, state } = useSidebar();
  const isCollapsed = state === "collapsed";

  return (
    <>
      <SidebarHeader
        className={
          isCollapsed
            ? "before:h-title-bar before:bg-background relative z-20 overflow-visible before:absolute before:inset-x-0 before:top-0 before:-mr-px"
            : ""
        }
      >
        <div className="window-drag pl-window-buttons-2.5 relative flex h-14 w-full min-w-max items-center pr-2.5">
          {isMobile ? null : <SidebarTrigger />}
          {isCollapsed ? null : (
            <Logo className="pl-2 text-xl" label={m.common_app_name()} />
          )}
        </div>
        <div className="px-2.5 pb-3">
          <ComposeButton
            className="w-full"
            isCompact={isCollapsed}
            onCompose={() => {
              setOpenMobile(false);
            }}
          />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label={m.mail_folders()}>
          <QueryStates
            isCompact={isCollapsed}
            messages={{
              loadFailed: m.mail_folders_failed,
              loading: m.mail_folders_loading,
            }}
            options={foldersQuery()}
            skeleton={<FoldersSkeleton />}
          >
            {(folders) => <Folders folder={folder} folders={folders} />}
          </QueryStates>
        </nav>
      </SidebarContent>
      <SidebarFooter
        className={`pb-safe-2 items-center pt-2 ${isCollapsed ? "flex-col" : "gap-2 pr-2 pl-5"}`}
      >
        {isCollapsed ? null : (
          <p
            className="text-sidebar-foreground/70 min-w-0 flex-1 truncate text-xs"
            title={email}
          >
            {email}
          </p>
        )}
        <SidebarTooltip
          isIcon
          label={m.mail_shortcuts()}
          render={
            <Button
              className="pointer-coarse:hidden"
              onClick={onHelp}
              size="icon"
              variant="ghost"
            />
          }
        >
          <RiKeyboardLine aria-hidden />
        </SidebarTooltip>
        <SidebarTooltip
          isIcon
          label={m.settings_title()}
          render={
            <Link
              className={buttonVariants({ size: "icon", variant: "ghost" })}
              to="/settings"
            />
          }
        >
          <RiSettings3Line aria-hidden />
        </SidebarTooltip>
      </SidebarFooter>
      {isMobile ? null : <SidebarRail />}
    </>
  );
};
