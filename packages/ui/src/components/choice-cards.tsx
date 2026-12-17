import { RiCheckLine } from "@remixicon/react";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";

/** Cards to pick one of, for options better shown than told: each draws a preview of what it gives. */
function ChoiceCards<Value extends string = string>({
  className,
  ...props
}: Omit<ComponentProps<typeof RadioGroup<Value>>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <RadioGroup<Value>
      className={cn("grid w-full gap-2 @xl:w-80", className)}
      {...props}
    />
  );
}

function ChoiceCard({
  children,
  className,
  preview,
  ...props
}: Omit<ComponentProps<typeof Radio>, "children" | "className"> & {
  children: ReactNode;
  className?: string | undefined;
  /** What the choice looks like, hidden from screen readers: `children` names it. */
  preview: ReactNode;
}) {
  return (
    <Radio
      className={cn(
        "hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-ring/30 data-checked:border-primary text-muted-foreground data-checked:text-foreground relative flex min-w-0 flex-col items-stretch gap-2 rounded-2xl border p-2 text-center text-sm font-medium transition-colors outline-none focus-visible:ring-3 data-disabled:pointer-events-none data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <span aria-hidden="true">{preview}</span>
      <span className="truncate">{children}</span>
      <RadioIndicator className="bg-primary text-primary-foreground ring-card absolute -top-1.5 -right-1.5 grid size-4 place-content-center rounded-full ring-2">
        <RiCheckLine aria-hidden="true" className="size-3" />
      </RadioIndicator>
    </Radio>
  );
}

export { ChoiceCard, ChoiceCards };
