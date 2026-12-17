import { SelectContent, SelectItem } from "@courriel/ui/select";

import type { SelectOption } from "#/field-option.ts";

export function FormSelectOptions({
  options,
}: Readonly<{ options: readonly SelectOption[] }>) {
  return (
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value}>
          {option.icon}
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  );
}
