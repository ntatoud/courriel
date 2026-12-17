import type { ReactNode } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@courriel/ui/select";

import { FieldControlError } from "#/field-control-error.tsx";
import { useFieldControl } from "#/use-field-control.ts";

interface SelectOption {
  readonly value: string;
  readonly label: string;
  /** Drawn before the label, in the list and once chosen. */
  readonly icon?: ReactNode;
}

const selectedValue = <SelectValue />;

function itemsOf(
  options: readonly SelectOption[],
  noneLabel: string | undefined
) {
  if (noneLabel === undefined) {
    return [...options];
  }

  return [{ label: noneLabel, value: "" }, ...options];
}

function selectedOf(value: string, noneLabel: string | undefined) {
  if (value === "" && noneLabel === undefined) {
    return null;
  }

  return value;
}

export function FormSelectField({
  options,
  placeholder = "",
  noneLabel,
}: Readonly<{
  options: readonly SelectOption[];
  placeholder?: string;
  noneLabel?: string;
}>) {
  const control = useFieldControl();
  const { field, id, invalid, describedBy } = control;

  const items = itemsOf(options, noneLabel);
  const chosen = items.find(({ value }) => value === field.state.value);

  return (
    <>
      <Select
        items={items}
        value={selectedOf(field.state.value, noneLabel)}
        onValueChange={(value) => {
          control.change(value ?? "");
        }}
        placeholder={placeholder}
        name={field.name}
        onOpenChange={(open) => {
          if (!open) {
            field.handleBlur();
          }
        }}
      >
        <SelectTrigger
          id={id}
          className="w-full text-sm pointer-coarse:text-base"
          aria-invalid={invalid}
          aria-describedby={describedBy}
        >
          {chosen?.icon}
          {selectedValue}
        </SelectTrigger>
        <SelectContent>
          {items.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.icon}
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldControlError control={control} />
    </>
  );
}
