"use client";

import { RiCloseLine } from "@remixicon/react";
import {
  createDialogController,
  DialogBackdrop as DialogBackdropPrimitive,
  DialogClose,
  DialogContent as DialogContentPrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  DialogTitle as DialogTitlePrimitive,
} from "@ui-sdk/react/dialog";
import type { DialogContentState } from "@ui-sdk/react/dialog";
import { cn } from "cn";
import { useState } from "react";
import type { ComponentProps, PointerEventHandler, ReactNode } from "react";

import { m } from "@courriel/i18n/messages";
import { Button } from "@courriel/ui/button";

const contentSizes = {
  default:
    "top-1/2 left-1/2 w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-6 sm:max-w-md",
  full: "top-[max(var(--edge)+env(safe-area-inset-top),var(--title-bar-height))] right-[calc(var(--edge)+env(safe-area-inset-right))] bottom-[calc(var(--edge)+env(safe-area-inset-bottom))] left-[calc(var(--edge)+env(safe-area-inset-left))] grid-rows-[auto_minmax(0,1fr)] gap-3 p-4 [--edge:--spacing(2)] md:[--edge:--spacing(10)]",
  panes:
    "inset-0 flex size-full max-h-none max-w-none flex-col overflow-hidden rounded-none p-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] md:inset-auto md:top-1/2 md:left-1/2 md:h-[min(44rem,calc(100dvh-2*max(2rem,var(--title-bar-height))))] md:w-[calc(100%-4rem)] md:max-w-4xl md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-4xl md:p-0",
};

/**
 * `full` takes the whole window but its edges, for content to look at: its first child is a header, the next one fills
 * the rest. `panes` keeps one height whatever it shows, and covers a phone: its children lay out their own header, with a
 * `DialogClose`, and scroll.
 */
function DialogContent<Payload = unknown>({
  className,
  children,
  onBackdropPointerDown,
  showCloseButton = true,
  size = "default",
  ...props
}: Omit<
  ComponentProps<typeof DialogContentPrimitive>,
  "className" | "children" | "render"
> & {
  className?: string | undefined;
  children?: ReactNode | ((state: DialogContentState<Payload>) => ReactNode);
  onBackdropPointerDown?: PointerEventHandler<HTMLDivElement> | undefined;
  showCloseButton?: boolean;
  size?: keyof typeof contentSizes;
}) {
  return (
    <>
      <DialogBackdropPrimitive
        className="fixed inset-0 isolate z-50 bg-black/30 transition-opacity duration-150 ease-out data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-sm"
        onPointerDown={onBackdropPointerDown}
      />
      <DialogContentPrimitive<Payload>
        className={cn(
          "bg-popover text-popover-foreground ring-foreground/5 dark:ring-foreground/10 fixed z-50 m-0 grid rounded-4xl border-0 p-6 text-sm shadow-xl ring-1 transition-[opacity,scale] duration-150 ease-out outline-none data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0 motion-safe:data-ending-style:scale-95 motion-safe:data-starting-style:scale-95",
          contentSizes[size],
          className
        )}
        render={({ children: resolved, ...content }) => (
          <div {...content}>
            {resolved}
            {showCloseButton && (
              <DialogClose
                render={
                  <Button
                    variant="ghost"
                    className="bg-secondary absolute top-4 right-4"
                    size="icon-sm"
                  />
                }
              >
                <RiCloseLine />
                <span className="sr-only">{m.ui_close()}</span>
              </DialogClose>
            )}
          </div>
        )}
        {...props}
      >
        {children}
      </DialogContentPrimitive>
    </>
  );
}

function DialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    />
  );
}

const titleSizes = {
  default: "text-base leading-none font-medium",
  lg: "text-lg font-semibold",
};

/** @systomic-allow className layout */
function DialogTitle({
  className,
  size = "default",
  ...props
}: Omit<ComponentProps<typeof DialogTitlePrimitive>, "className"> & {
  className?: string | undefined;
  size?: keyof typeof titleSizes;
}) {
  return (
    <DialogTitlePrimitive
      className={cn("font-heading", titleSizes[size], className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: Omit<ComponentProps<typeof DialogDescriptionPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <DialogDescriptionPrimitive
      className={cn(
        "text-muted-foreground *:[a]:hover:text-foreground text-sm *:[a]:underline *:[a]:underline-offset-3",
        className
      )}
      {...props}
    />
  );
}

export {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
};

/** The controller of a dialog its component creates once: open it from a menu item or any code (ui-sdk controllers). */
function useDialogController() {
  return useState(createDialogController)[0];
}

/** What `useDialogController` gives: pass it to `Dialog` and call its `open()`. */
type DialogController = ReturnType<typeof createDialogController>;

export { useDialogController };

export type { DialogController };

export { Dialog, DialogClose, DialogTrigger } from "@ui-sdk/react/dialog";
