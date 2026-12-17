import { InputGroup as InputGroupPrimitive } from "@ui-sdk/react/input";
import { cn } from "cn";
import type { ComponentProps } from "react";

import { Button } from "@courriel/ui/button";
import { Input, inputClassName } from "@courriel/ui/input";

function InputGroup({
  className,
  ...props
}: Omit<ComponentProps<typeof InputGroupPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <InputGroupPrimitive
      role="group"
      className={cn(
        "group/input-group bg-input/50 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-ring/30 has-[[data-slot][aria-invalid=true]]:border-destructive has-[[data-slot][aria-invalid=true]]:ring-destructive/20 dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 relative flex h-9 w-full min-w-0 items-center rounded-4xl border border-transparent transition-[color,box-shadow,background-color] outline-none has-disabled:opacity-50 has-[[data-slot][aria-invalid=true]]:ring-3 has-[input:focus-visible]:ring-3 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
        className
      )}
      {...props}
    />
  );
}

function InputGroupAddon({ className, ...props }: ComponentProps<"fieldset">) {
  return (
    <fieldset
      data-slot="input-group-addon"
      data-align="inline-start"
      className={cn(
        "text-muted-foreground order-first flex h-auto min-w-0 cursor-text items-center justify-center gap-2 py-2 pl-3 text-sm font-medium select-none group-data-[disabled=true]/input-group:opacity-50 [&>svg:not([class*='size-'])]:size-4",
        className
      )}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("button")) {
          return;
        }

        event.currentTarget.parentElement?.querySelector("input")?.focus();
      }}
      {...props}
    />
  );
}

function InputGroupButton({
  className,
  type = "button",
  ...props
}: Omit<ComponentProps<typeof Button>, "size" | "variant" | "type"> & {
  type?: "button" | "submit" | "reset";
}) {
  return (
    <Button
      type={type}
      variant="ghost"
      className={cn(
        "mr-1 flex size-6 items-center gap-2 rounded-xl p-0 text-sm shadow-none",
        className
      )}
      {...props}
    />
  );
}

const controlClassName =
  "h-full flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent";

/** For a ui-sdk input that is not our `Input`, such as the control of a PasswordInput. */
const inputGroupInputClassName = cn(inputClassName, controlClassName);

function InputGroupInput({
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "size">) {
  return <Input className={cn(controlClassName, className)} {...props} />;
}

export {
  inputGroupInputClassName,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
};
