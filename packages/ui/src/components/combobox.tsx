"use client";

import { RiCheckLine, RiCloseLine } from "@remixicon/react";
import {
  ComboboxChip as ComboboxChipPrimitive,
  ComboboxChipRemove,
  ComboboxChips as ComboboxChipsPrimitive,
  ComboboxContent as ComboboxContentPrimitive,
  ComboboxEmpty as ComboboxEmptyPrimitive,
  ComboboxInput as ComboboxInputPrimitive,
  ComboboxItem as ComboboxItemPrimitive,
  ComboboxItemIndicator,
  ComboboxList as ComboboxListPrimitive,
} from "@ui-sdk/react/combobox";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

import { InputGroup, inputGroupInputClassName } from "@courriel/ui/input-group";

import { ComboboxInputButtons } from "#/lib/combobox-input-buttons.tsx";

function ComboboxInput({
  className,
  disabled = false,
  showTrigger = true,
  showClear = false,
  size = "md",
  ...props
}: Omit<ComponentProps<typeof ComboboxInputPrimitive>, "className" | "size"> & {
  className?: string | undefined;
  showTrigger?: boolean;
  showClear?: boolean;
  size?: NonNullable<ComponentProps<typeof InputGroup>["size"]>;
}) {
  return (
    <InputGroup size={size} className={cn("w-auto", className)}>
      <ComboboxInputPrimitive
        className={inputGroupInputClassName}
        disabled={disabled}
        {...props}
      />
      <ComboboxInputButtons
        disabled={disabled}
        showClear={showClear}
        showTrigger={showTrigger}
      />
    </InputGroup>
  );
}

/** With `multiple`: the chosen values, each a `ComboboxChip`, then a `ComboboxChipsInput`, on as many lines as they need. */
function ComboboxChips({
  className,
  ...props
}: WithClassName<ComponentProps<typeof ComboboxChipsPrimitive>>) {
  return (
    <ComboboxChipsPrimitive
      className={cn("flex min-w-0 flex-wrap items-center gap-1", className)}
      {...props}
    />
  );
}

function ComboboxChip<Value = string>({
  children,
  className,
  invalid = false,
  removeLabel,
  ...props
}: WithClassName<ComponentProps<typeof ComboboxChipPrimitive<Value>>> & {
  invalid?: boolean;
  removeLabel: string;
}) {
  return (
    <ComboboxChipPrimitive
      className={cn(
        "bg-muted focus-visible:ring-ring/50 flex h-7 max-w-full items-center gap-0.5 rounded-full pr-1 pl-2.5 text-sm outline-none focus-visible:ring-3 pointer-coarse:h-8",
        invalid && "bg-destructive/10 text-destructive",
        className
      )}
      {...props}
    >
      <span className="truncate">{children}</span>
      <ComboboxChipRemove
        aria-label={removeLabel}
        className="hover:bg-foreground/10 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full pointer-coarse:size-7"
      >
        <RiCloseLine aria-hidden="true" className="size-3.5" />
      </ComboboxChipRemove>
    </ComboboxChipPrimitive>
  );
}

/** The input after the chips, without a frame of its own. */
function ComboboxChipsInput({
  className,
  ...props
}: Omit<ComponentProps<typeof ComboboxInputPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <ComboboxInputPrimitive
      className={cn(
        "h-7 min-w-16 flex-1 bg-transparent text-base outline-none md:text-sm pointer-coarse:h-9",
        className
      )}
      {...props}
    />
  );
}

function ComboboxContent({
  className,
  ...props
}: WithClassName<ComponentProps<typeof ComboboxContentPrimitive>>) {
  return (
    <ComboboxContentPrimitive
      className={cn(
        "bg-popover text-popover-foreground ring-foreground/5 dark:ring-foreground/10 z-50 flex max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) min-w-[calc(var(--anchor-width)+--spacing(7))] origin-(--transform-origin) flex-col overflow-hidden rounded-3xl shadow-lg ring-1 transition-[opacity,scale] duration-150 ease-out data-ending-style:opacity-0 data-ending-style:duration-100 data-starting-style:opacity-0 motion-safe:data-ending-style:scale-95 motion-safe:data-starting-style:scale-95",
        className
      )}
      {...props}
    />
  );
}

function ComboboxList({
  className,
  ...props
}: WithClassName<ComponentProps<typeof ComboboxListPrimitive>>) {
  return (
    <ComboboxListPrimitive
      className={cn(
        "no-scrollbar max-h-72 min-h-0 scroll-py-1.5 overflow-y-auto overscroll-contain p-1.5",
        className
      )}
      {...props}
    />
  );
}

function ComboboxItem<Value = string>({
  className,
  children,
  ...props
}: WithClassName<ComponentProps<typeof ComboboxItemPrimitive<Value>>>) {
  return (
    <ComboboxItemPrimitive
      className={cn(
        "data-highlighted:bg-accent data-highlighted:text-accent-foreground data-highlighted:**:text-accent-foreground relative flex w-full cursor-default items-center gap-2.5 rounded-2xl py-2 pr-8 pl-3 text-sm font-medium outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:py-2.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {children}
      <ComboboxItemIndicator className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
        <RiCheckLine aria-hidden="true" />
      </ComboboxItemIndicator>
    </ComboboxItemPrimitive>
  );
}

function ComboboxEmpty({
  className,
  ...props
}: WithClassName<ComponentProps<typeof ComboboxEmptyPrimitive>>) {
  return (
    <ComboboxEmptyPrimitive
      className={cn(
        "text-muted-foreground w-full justify-center text-center text-sm data-empty:flex data-empty:py-2",
        className
      )}
      {...props}
    />
  );
}

export type WithClassName<Props> = Omit<Props, "className" | "children"> & {
  className?: string | undefined;
  children?: ReactNode;
};

export {
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
};

export { Combobox, ComboboxValue } from "@ui-sdk/react/combobox";
