"use client";

import {
  createConfirm,
  AlertDialogBackdrop as AlertDialogBackdropPrimitive,
  AlertDialogClose,
  AlertDialogContent as AlertDialogContentPrimitive,
  AlertDialogDescription as AlertDialogDescriptionPrimitive,
  AlertDialogTitle as AlertDialogTitlePrimitive,
} from "@ui-sdk/react/alert-dialog";
import type { DialogContentState } from "@ui-sdk/react/dialog";
import { cn } from "cn";
import { useState } from "react";
import type { ComponentProps, ReactNode } from "react";

import { Button, buttonVariants } from "@courriel/ui/button";

function AlertDialogContent<Payload = unknown>({
  className,
  size = "default",
  ...props
}: Omit<
  ComponentProps<typeof AlertDialogContentPrimitive>,
  "className" | "children"
> & {
  className?: string | undefined;
  children?: ReactNode | ((state: DialogContentState<Payload>) => ReactNode);
  size?: "default" | "sm";
}) {
  return (
    <>
      <AlertDialogBackdropPrimitive className="fixed inset-0 isolate z-50 bg-black/30 transition-opacity duration-150 ease-out data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-sm" />
      <AlertDialogContentPrimitive<Payload>
        data-size={size}
        className={cn(
          "group/alert-dialog-content bg-popover text-popover-foreground ring-foreground/5 dark:ring-foreground/10 fixed top-1/2 left-1/2 z-50 m-0 grid w-full -translate-x-1/2 -translate-y-1/2 gap-6 rounded-4xl border-0 p-6 shadow-xl ring-1 transition-[opacity,scale] duration-150 ease-out outline-none data-closed:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0 data-[size=default]:max-w-xs data-[size=sm]:max-w-xs motion-safe:data-ending-style:scale-95 motion-safe:data-starting-style:scale-95 data-[size=default]:sm:max-w-md",
          className
        )}
        {...props}
      />
    </>
  );
}

function AlertDialogHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn(
        "grid grid-rows-[auto_1fr] place-items-center gap-1.5 text-center has-data-[slot=alert-dialog-media]:grid-rows-[auto_auto_1fr] has-data-[slot=alert-dialog-media]:gap-x-6 sm:group-data-[size=default]/alert-dialog-content:place-items-start sm:group-data-[size=default]/alert-dialog-content:text-left sm:group-data-[size=default]/alert-dialog-content:has-data-[slot=alert-dialog-media]:grid-rows-[auto_1fr]",
        className
      )}
      {...props}
    />
  );
}

function AlertDialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 group-data-[size=sm]/alert-dialog-content:grid group-data-[size=sm]/alert-dialog-content:grid-cols-2 sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    />
  );
}

/** @systomic-allow className layout */
function AlertDialogTitle({
  className,
  ...props
}: Omit<ComponentProps<typeof AlertDialogTitlePrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <AlertDialogTitlePrimitive
      className={cn(
        "font-heading text-lg font-medium sm:group-data-[size=default]/alert-dialog-content:group-has-data-[slot=alert-dialog-media]/alert-dialog-content:col-start-2",
        className
      )}
      {...props}
    />
  );
}

function AlertDialogDescription({
  className,
  ...props
}: Omit<ComponentProps<typeof AlertDialogDescriptionPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <AlertDialogDescriptionPrimitive
      className={cn(
        "text-muted-foreground *:[a]:hover:text-foreground text-sm text-balance md:text-pretty *:[a]:underline *:[a]:underline-offset-3",
        className
      )}
      {...props}
    />
  );
}

/** The Close part that answers yes to a `useConfirm` question: its `value` is `confirm`. With an `href`, it is a link that also opens it in a new tab. */
function AlertDialogConfirm({
  href,
  variant = "default",
  size = "default",
  ...props
}: Omit<
  ComponentProps<typeof AlertDialogClose>,
  "className" | "render" | "value"
> &
  Pick<ComponentProps<typeof Button>, "variant" | "size"> & {
    href?: string | undefined;
  }) {
  return (
    <AlertDialogClose
      render={
        href === undefined ? (
          <Button variant={variant} size={size} />
        ) : (
          <a
            className={buttonVariants({ size, variant })}
            href={href}
            rel="noreferrer"
            target="_blank"
          />
        )
      }
      value="confirm"
      {...props}
    />
  );
}

function AlertDialogCancel({
  variant = "outline",
  size = "default",
  ...props
}: Omit<ComponentProps<typeof AlertDialogClose>, "className" | "render"> &
  Pick<ComponentProps<typeof Button>, "variant" | "size">) {
  return (
    <AlertDialogClose
      render={<Button variant={variant} size={size} />}
      {...props}
    />
  );
}

export {
  AlertDialogCancel,
  AlertDialogConfirm,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
};

/**
 * A question its component creates once: `await confirm(payload)` opens the alert dialog given `confirm.controller`,
 * and resolves `true` when its `AlertDialogConfirm` closes it, `false` on Cancel or Escape.
 */
function useConfirm<Payload>() {
  return useState(() => createConfirm<Payload>())[0];
}

type Confirm<Payload> = ReturnType<typeof createConfirm<Payload>>;

export { useConfirm };

export type { Confirm };

export { AlertDialog, AlertDialogTrigger } from "@ui-sdk/react/alert-dialog";
