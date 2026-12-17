"use client";

import {
  Avatar as AvatarPrimitive,
  AvatarFallback as AvatarFallbackPrimitive,
  AvatarImage as AvatarImagePrimitive,
} from "@ui-sdk/react/avatar";
import { cn } from "cn";
import type { ComponentProps } from "react";

import { labelTints } from "#/lib/label-tints.ts";
import type { LabelTint } from "#/lib/label-tints.ts";

function Avatar({
  className,
  size = "default",
  ...props
}: Omit<ComponentProps<typeof AvatarPrimitive>, "className"> & {
  className?: string | undefined;
  size?: "default" | "sm" | "lg";
}) {
  return (
    <AvatarPrimitive
      data-size={size}
      className={cn(
        "group/avatar after:border-border relative flex size-8 shrink-0 rounded-full select-none after:absolute after:inset-0 after:rounded-full after:border after:mix-blend-darken data-[size=lg]:size-10 data-[size=sm]:size-6 dark:after:mix-blend-lighten",
        className
      )}
      {...props}
    />
  );
}

function AvatarImage({
  className,
  ...props
}: Omit<ComponentProps<typeof AvatarImagePrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <AvatarImagePrimitive
      className={cn(
        "aspect-square size-full rounded-full object-cover",
        className
      )}
      {...props}
    />
  );
}

function AvatarFallback({
  className,
  tint,
  ...props
}: Omit<ComponentProps<typeof AvatarFallbackPrimitive>, "className"> & {
  className?: string | undefined;
  tint?: LabelTint | undefined;
}) {
  return (
    <AvatarFallbackPrimitive
      className={cn(
        "bg-muted text-muted-foreground flex size-full items-center justify-center rounded-full text-sm group-data-[size=sm]/avatar:text-xs",
        tint !== undefined && labelTints[tint],
        className
      )}
      {...props}
    />
  );
}

export { Avatar, AvatarImage, AvatarFallback };
