import { useSelector } from "@tanstack/react-form";
import { useId } from "react";

import { useFieldContext } from "#/context.ts";
import { useFormFieldLayout } from "#/form-field.tsx";
import { toMessage } from "#/messages.ts";
import type { Message } from "#/messages.ts";

function describedByOf(ids: readonly (string | false)[]) {
  const shown = ids.filter((id) => id !== false);

  return shown.length === 0 ? undefined : shown.join(" ");
}

interface FieldControl<Value> {
  readonly change: (value: Value) => void;
  readonly describedBy: string | undefined;
  readonly errorId: string;
  readonly errors: readonly (Message | undefined)[];
  readonly field: ReturnType<typeof useFieldContext<Value>>;
  readonly id: string;
  readonly invalid: boolean;
}

/**
 * What a field component wires to its control: the field of its `form.AppField`, the id of its `field.Root`
 * (its own without one), and its errors, shown once the field is touched; a submit touches every field.
 * `describedBy` names its `field.Description`, or its errors while they show, which take the description's place.
 */
export function useFieldControl<Value = string>() {
  const field = useFieldContext<Value>();
  const meta = useSelector(field.store, (state) => state.meta);
  const ownId = useId();
  const layout = useFormFieldLayout();
  const id = layout?.id ?? ownId;
  const errorId = `${id}-error`;
  const invalid = meta.isTouched && !meta.isValid;

  function change(value: Value) {
    if (field.state.meta.errorMap.onServer !== undefined) {
      field.setErrorMap({ onServer: undefined });
    }

    field.handleChange(value);
  }

  return {
    change,
    describedBy: describedByOf([
      layout?.hasDescription === true && !invalid && layout.descriptionId,
      invalid && errorId,
    ]),
    errorId,
    errors: meta.errors.map(toMessage),
    field,
    id,
    invalid,
  } satisfies FieldControl<Value>;
}
