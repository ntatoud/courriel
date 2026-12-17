import { cn } from "cn";
import type { ComponentProps } from "react";

import { labelTints } from "#/lib/label-tints.ts";
import type { LabelTint } from "#/lib/label-tints.ts";

const variants = {
  ...labelTints,
  secondary: "bg-secondary text-secondary-foreground",
};

/** @systomic-allow className layout */
function Badge({
  className,
  variant = "secondary",
  ...props
}: Omit<ComponentProps<"span">, "className"> & {
  className?: string | undefined;
  variant?: LabelTint | "secondary";
}) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-3xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors [&>svg]:pointer-events-none [&>svg]:size-3!",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
