"use client";

import {
  DrawerBackdrop as SheetBackdropPrimitive,
  DrawerContent as SheetContentPrimitive,
  DrawerTitle as SheetTitlePrimitive,
} from "@ui-sdk/react/drawer";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { SheetCloseButton } from "#/lib/sheet-close-button.tsx";

/** The drawer slides itself from `side`, a prop of `Sheet`: the content leaves its position and translate to it. */
function SheetContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: Omit<
  ComponentProps<typeof SheetContentPrimitive>,
  "className" | "children"
> & {
  className?: string | undefined;
  children?: ReactNode;
  showCloseButton?: boolean;
}) {
  return (
    <>
      <SheetBackdropPrimitive className="fixed inset-0 size-full bg-black/30 supports-backdrop-filter:backdrop-blur-sm" />
      <SheetContentPrimitive
        className={cn(
          "bg-popover text-popover-foreground flex flex-col gap-4 bg-clip-padding pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-sm shadow-xl data-[side=bottom]:h-auto data-[side=bottom]:w-full data-[side=bottom]:border-t data-[side=bottom]:pt-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:pl-[env(safe-area-inset-left)] data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:pr-[env(safe-area-inset-right)] data-[side=top]:h-auto data-[side=top]:w-full data-[side=top]:border-b data-[side=top]:pb-0 data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && <SheetCloseButton />}
      </SheetContentPrimitive>
    </>
  );
}

function SheetTitle({
  className,
  ...props
}: Omit<ComponentProps<typeof SheetTitlePrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <SheetTitlePrimitive
      className={cn(
        "font-heading text-foreground text-base font-medium",
        className
      )}
      {...props}
    />
  );
}

export { SheetContent, SheetTitle };

export {
  Drawer as Sheet,
  DrawerTrigger as SheetTrigger,
} from "@ui-sdk/react/drawer";
