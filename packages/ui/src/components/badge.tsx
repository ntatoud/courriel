import { mergeProps, renderElement } from "@ui-sdk/react/primitive";
import type { PartProps } from "@ui-sdk/react/primitive";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";

const badgeVariants = cva(
  "group/badge focus-visible:border-ring focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-3xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-[3px] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        blue: "bg-label-blue-tint text-secondary-foreground",
        default:
          "bg-primary text-primary-foreground [a]:hover:bg-primary-hover bg-(image:--primary-sheen)",
        destructive:
          "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
        ghost:
          "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
        green: "bg-label-green-tint text-secondary-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        orange: "bg-label-orange-tint text-secondary-foreground",
        outline:
          "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
        pink: "bg-label-pink-tint text-secondary-foreground",
        purple: "bg-label-purple-tint text-secondary-foreground",
        red: "bg-label-red-tint text-secondary-foreground",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        teal: "bg-label-teal-tint text-secondary-foreground",
        yellow: "bg-label-yellow-tint text-secondary-foreground",
      },
    },
  }
);

/** @systomic-allow className layout */
function Badge({
  className,
  variant = "default",
  render,
  ...props
}: Omit<PartProps<"span">, "className"> &
  VariantProps<typeof badgeVariants> & {
    className?: string | undefined;
  }) {
  const variantClassName = badgeVariants({ variant });

  return renderElement(
    "span",
    mergeProps(
      {
        className: cn(variantClassName, className),
        "data-slot": "badge",
        "data-variant": variant,
      },
      props
    ),
    render
  );
}

export { Badge, badgeVariants };
