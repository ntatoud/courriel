import {
  Field as FieldPrimitive,
  FieldDescription as FieldDescriptionPrimitive,
  FieldLabel as FieldLabelPrimitive,
} from "@ui-sdk/react/field";
import { cn } from "cn";
import type { ComponentProps } from "react";

import { labelClassName } from "@courriel/ui/label";

function Field({
  className,
  ...props
}: Omit<ComponentProps<typeof FieldPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <FieldPrimitive
      className={cn(
        "group/field data-invalid:text-destructive flex w-full flex-col gap-3 [&>:not([popover],.sr-only)]:w-full",
        className
      )}
      {...props}
    />
  );
}

function FieldLabel({
  className,
  ...props
}: Omit<ComponentProps<typeof FieldLabelPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <FieldLabelPrimitive
      className={cn(
        labelClassName,
        "w-fit leading-snug group-data-disabled/field:opacity-50",
        className
      )}
      {...props}
    />
  );
}

function FieldTitle({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="field-label"
      className={cn(
        "flex w-fit items-center gap-2 text-sm font-medium group-data-disabled/field:opacity-50",
        className
      )}
      {...props}
    />
  );
}

function FieldDescription({
  className,
  ...props
}: Omit<ComponentProps<typeof FieldDescriptionPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <FieldDescriptionPrimitive
      className={cn(
        "text-muted-foreground text-left text-sm leading-normal font-normal group-has-data-horizontal/field:text-balance",
        "last:mt-0 nth-last-2:-mt-1",
        "[&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4",
        className
      )}
      {...props}
    />
  );
}

const fieldErrorClassName = "text-sm font-normal text-destructive";

export { fieldErrorClassName, Field, FieldLabel, FieldDescription, FieldTitle };
