import { Switch as SwitchPrimitive, SwitchThumb } from "@ui-sdk/react/switch";
import { cn } from "cn";
import type { ComponentProps } from "react";

function Switch({
  className,
  ...props
}: Omit<ComponentProps<typeof SwitchPrimitive>, "className" | "children"> & {
  className?: string | undefined;
}) {
  return (
    <SwitchPrimitive
      className={cn(
        "peer focus-visible:border-ring focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-unchecked:bg-input/90 relative inline-flex h-5 w-11 shrink-0 items-center rounded-4xl border-2 transition-[background-color,border-color,box-shadow] outline-none after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:ring-3 aria-invalid:ring-3 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-unchecked:border-transparent",
        className
      )}
      {...props}
    >
      <SwitchThumb className="bg-background dark:data-checked:bg-primary-foreground dark:data-unchecked:bg-foreground pointer-events-none block h-4 w-6 rounded-xl shadow-sm ring-0 transition-transform data-checked:translate-x-[calc(100%-8px)] data-unchecked:translate-x-0" />
    </SwitchPrimitive>
  );
}

export { Switch };
