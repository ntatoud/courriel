import {
  PasswordInput as PasswordInputPrimitive,
  PasswordInputControl as PasswordInputControlPrimitive,
  PasswordInputToggle as PasswordInputTogglePrimitive,
} from "@ui-sdk/react/password-input";
import { cn } from "cn";
import type { ComponentProps } from "react";

import {
  InputGroup,
  InputGroupButton,
  inputGroupInputClassName,
} from "@courriel/ui/input-group";

function PasswordInput(
  props: Omit<
    ComponentProps<typeof PasswordInputPrimitive>,
    "render" | "className"
  >
) {
  return <PasswordInputPrimitive render={<InputGroup />} {...props} />;
}

function PasswordInputControl({
  className,
  ...props
}: Omit<ComponentProps<typeof PasswordInputControlPrimitive>, "className"> & {
  className?: string | undefined;
}) {
  return (
    <PasswordInputControlPrimitive
      className={cn(inputGroupInputClassName, className)}
      {...props}
    />
  );
}

function PasswordInputToggle(
  props: Omit<
    ComponentProps<typeof PasswordInputTogglePrimitive>,
    "render" | "className"
  >
) {
  return (
    <PasswordInputTogglePrimitive render={<InputGroupButton />} {...props} />
  );
}

export { PasswordInput, PasswordInputControl, PasswordInputToggle };
