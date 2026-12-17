"use client";

import { RiSidebarFoldLine, RiSidebarUnfoldLine } from "@remixicon/react";
import { mergeProps, renderElement } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import { cn } from "cn";
import { createContext, use, useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";
import { ResizeHandle } from "@courriel/ui/resize-handle";
import { Sheet, SheetContent, SheetTitle } from "@courriel/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@courriel/ui/tooltip";

const LG_BREAKPOINT = "(min-width: 64rem)";

type SidebarSize = Pick<
  ComponentProps<typeof ResizeHandle>,
  "max" | "min" | "onResize" | "width"
>;

interface SidebarContextValue {
  isMobile: boolean;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  size: SidebarSize;
  state: "collapsed" | "expanded";
  toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

function useSidebar() {
  const context = use(SidebarContext);

  if (context === null) {
    throw new Error("useSidebar is used outside a SidebarProvider.");
  }

  return context;
}

/** Under `lg` the sidebar is a sheet that never collapses, so `toggleSidebar` opens and closes that instead. */
function SidebarProvider({
  className,
  onOpenChange,
  open,
  size,
  ...props
}: ComponentProps<"div"> & {
  onOpenChange: (open: boolean) => void;
  open: boolean;
  size: SidebarSize;
}) {
  const [openMobile, setOpenMobile] = useState(false);

  return (
    <SidebarContext
      value={{
        isMobile: false,
        openMobile,
        setOpenMobile,
        size,
        state: open ? "expanded" : "collapsed",
        toggleSidebar: () => {
          if (globalThis.matchMedia(LG_BREAKPOINT).matches) {
            onOpenChange(!open);
          } else {
            setOpenMobile(!openMobile);
          }
        },
      }}
    >
      <div
        data-slot="sidebar-wrapper"
        className={cn("flex", className)}
        {...props}
      />
    </SidebarContext>
  );
}

/** Beside the page, where it collapses to a strip of icons; under `lg`, in a sheet that `title` names. */
function Sidebar({ children, title }: { children: ReactNode; title: string }) {
  const context = useSidebar();

  return (
    <>
      <aside
        data-slot="sidebar"
        data-state={context.state}
        className="bg-sidebar text-sidebar-foreground border-sidebar-border ease-drawer relative hidden w-(--panel-width,15rem) max-w-3/10 shrink-0 flex-col border-r transition-[width] duration-200 data-resizing:transition-none data-[state=collapsed]:w-14 motion-reduce:transition-none lg:flex"
      >
        {children}
      </aside>
      <Sheet
        onOpenChange={context.setOpenMobile}
        open={context.openMobile}
        side="left"
      >
        <SheetContent className="bg-sidebar text-sidebar-foreground gap-0">
          <SheetTitle className="sr-only">{title}</SheetTitle>
          <SidebarContext
            value={{ ...context, isMobile: true, state: "expanded" }}
          >
            {children}
          </SidebarContext>
        </SheetContent>
      </Sheet>
    </>
  );
}

function SidebarHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn("flex shrink-0 flex-col overflow-hidden", className)}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn(
        "min-h-0 flex-1 overflow-x-hidden overflow-y-auto mask-b-from-[calc(100%-1.5rem)] px-2 pb-6",
        className
      )}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn("flex shrink-0 overflow-hidden", className)}
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="sidebar-group"
      className={cn("flex flex-col", className)}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn("flex flex-col", className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      className={cn("group/menu-item relative", className)}
      {...props}
    />
  );
}

/**
 * Names what it renders with `label`, and shows it once the sidebar leaves no room for words; `isIcon` for what has no
 * words in either state.
 */
function SidebarTooltip({
  isIcon = false,
  label,
  ...props
}: ComponentProps<typeof TooltipTrigger> & {
  isIcon?: boolean;
  label: ReactNode;
}) {
  const isCollapsed = useSidebar().state === "collapsed";

  return (
    <Tooltip disabled={!isIcon && !isCollapsed} type="label">
      <TooltipTrigger {...props} />
      <TooltipContent side={isCollapsed ? "right" : "top"}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function SidebarMenuButton({
  className,
  render,
  tooltip,
  ...props
}: Omit<PartProps<"button">, "className"> & {
  className?: string | undefined;
  tooltip?: ReactNode;
}) {
  const own = mergeProps(
    {
      className: cn(
        "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 active:bg-sidebar-accent focus-visible:ring-sidebar-ring/50 aria-[current]:bg-sidebar-accent aria-[current]:text-sidebar-accent-foreground aria-[current]:[&_svg]:text-sidebar-primary relative flex h-8 w-full items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-100 outline-none select-none focus-visible:ring-3 pointer-coarse:h-11 pointer-coarse:group-has-data-[slot=sidebar-menu-action]/menu-item:pr-12 [&_svg]:size-4 [&_svg]:shrink-0",
        className
      ),
      "data-slot": "sidebar-menu-button",
    },
    props
  );

  return tooltip === undefined ? (
    renderElement("button", own, render)
  ) : (
    <SidebarTooltip
      label={tooltip}
      {...own}
      {...(render !== undefined && { render })}
    />
  );
}

/** How many, at the end of a row: it makes way for the row's action. */
function SidebarMenuBadge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="sidebar-menu-badge"
      className={cn(
        "text-xs tabular-nums pointer-fine:group-has-data-[slot=sidebar-menu-action]/menu-item:group-focus-within/menu-item:opacity-0 pointer-fine:group-has-data-[slot=sidebar-menu-action]/menu-item:group-hover/menu-item:opacity-0",
        className
      )}
      {...props}
    />
  );
}

/** Over the end of a row, beside its `SidebarMenuButton`; a pointer shows it on hover. */
function SidebarMenuAction(props: ComponentProps<typeof Button>) {
  return (
    <div
      data-slot="sidebar-menu-action"
      className="absolute inset-y-0 right-0.5 flex items-center pointer-fine:opacity-0 pointer-fine:group-focus-within/menu-item:opacity-100 pointer-fine:group-hover/menu-item:opacity-100 pointer-fine:has-aria-expanded:opacity-100"
    >
      <Button size="icon-sm" variant="ghost" {...props} />
    </div>
  );
}

const toggleLabel = (state: SidebarContextValue["state"]) =>
  state === "expanded" ? m.ui_sidebar_collapse() : m.ui_sidebar_expand();

function SidebarTrigger() {
  const { state, toggleSidebar } = useSidebar();

  return (
    <SidebarTooltip
      isIcon
      label={toggleLabel(state)}
      render={<Button onClick={toggleSidebar} size="icon" variant="ghost" />}
    >
      {state === "expanded" ? (
        <RiSidebarFoldLine aria-hidden="true" />
      ) : (
        <RiSidebarUnfoldLine aria-hidden="true" />
      )}
    </SidebarTooltip>
  );
}

/** The edge of the sidebar, to drag or to press: a finger would press it by mistake, and has `SidebarTrigger`. */
function SidebarRail() {
  const { size, state, toggleSidebar } = useSidebar();

  if (state === "expanded") {
    return (
      <ResizeHandle
        {...size}
        label={m.ui_sidebar_resize()}
        onPress={toggleSidebar}
      />
    );
  }

  return (
    <button
      aria-label={toggleLabel(state)}
      className="hover:after:bg-sidebar-border absolute inset-y-0 -right-2 z-20 hidden w-3 cursor-e-resize select-none after:absolute after:inset-y-0 after:left-0.5 after:w-0.5 after:transition-colors lg:pointer-fine:block"
      data-slot="sidebar-rail"
      onClick={toggleSidebar}
      tabIndex={-1}
      title={toggleLabel(state)}
      type="button"
    />
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTooltip,
  SidebarTrigger,
  useSidebar,
};
