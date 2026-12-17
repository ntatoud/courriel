"use client";

import { RiCloseLine } from "@remixicon/react";
import {
  DialogClose,
  DialogContent as DialogContentPrimitive,
  DialogTitle as DialogTitlePrimitive,
} from "@ui-sdk/react/dialog";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "@courriel/ui/button";

/**
 * A dialog in a corner of a wide screen, over the whole of a phone, to keep a task at hand while the page is used: give
 * its `Dialog` `modal={false}`.
 */
function DockedDialogContent({
  className,
  children,
  ...props
}: Omit<
  ComponentProps<typeof DialogContentPrimitive>,
  "className" | "children"
> & {
  className?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <DialogContentPrimitive
      className={cn(
        "bg-popover text-popover-foreground ease-drawer fixed inset-0 z-40 m-0 flex size-full max-h-none max-w-none origin-bottom-right flex-col overflow-hidden border-0 p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-sm transition-[opacity,translate,scale] duration-300 outline-none data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-200 data-starting-style:opacity-0 motion-safe:max-md:data-ending-style:translate-y-full motion-safe:max-md:data-starting-style:translate-y-full md:inset-auto md:right-6 md:bottom-6 md:h-[min(40rem,calc(100dvh-3rem))] md:w-[min(38rem,calc(100vw-3rem))] md:rounded-4xl md:border md:pt-0 md:pb-0 md:shadow-2xl motion-safe:md:data-ending-style:translate-y-4 motion-safe:md:data-ending-style:scale-95 motion-safe:md:data-starting-style:translate-y-4 motion-safe:md:data-starting-style:scale-95",
        className
      )}
      {...props}
    >
      {children}
    </DialogContentPrimitive>
  );
}

function DockedDialogHeader({
  children,
  closeLabel,
}: {
  children: ReactNode;
  closeLabel: string;
}) {
  return (
    <div className="max-md:window-drag max-md:pl-window-buttons-4 flex h-14 shrink-0 items-center justify-between gap-2 px-4">
      <DialogTitlePrimitive className="font-heading truncate text-lg font-semibold">
        {children}
      </DialogTitlePrimitive>
      <DialogClose
        aria-label={closeLabel}
        render={<Button size="icon-sm" variant="secondary" />}
      >
        <RiCloseLine aria-hidden="true" />
      </DialogClose>
    </div>
  );
}

export { DockedDialogContent, DockedDialogHeader };
