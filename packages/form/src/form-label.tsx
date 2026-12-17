import { cn } from "cn";
import type { ComponentProps } from "react";

import { FieldLabel } from "@courriel/ui/field";

import { useRequiredFieldLayout } from "#/form-field.tsx";

export function FormLabel({
  className,
  children,
}: Pick<ComponentProps<typeof FieldLabel>, "children" | "className">) {
  const layout = useRequiredFieldLayout("field.Label");

  return (
    <FieldLabel htmlFor={layout.id} className={cn("text-sm", className)}>
      {children}
    </FieldLabel>
  );
}
