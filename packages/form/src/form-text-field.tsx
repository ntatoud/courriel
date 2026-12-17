import type { ComponentProps } from "react";

import { Input } from "@courriel/ui/input";

import { FieldControlError } from "#/field-control-error.tsx";
import { useFieldControl } from "#/use-field-control.ts";

export function FormTextField({
  autoComplete,
  placeholder,
  type,
  inputMode,
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
}: Pick<
  ComponentProps<typeof Input>,
  | "autoComplete"
  | "placeholder"
  | "type"
  | "inputMode"
  | "aria-describedby"
  | "aria-label"
>) {
  const control = useFieldControl();
  const { field, id, invalid, describedBy } = control;

  return (
    <>
      <Input
        id={id}
        name={field.name}
        value={field.state.value}
        onValueChange={control.change}
        onBlur={field.handleBlur}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        type={type}
        aria-describedby={describedBy ?? ariaDescribedBy}
        aria-invalid={invalid}
        aria-label={ariaLabel}
      />
      <FieldControlError control={control} />
    </>
  );
}
