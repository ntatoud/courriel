import { useSelector } from "@tanstack/react-form";
import { use, useId } from "react";
import type { ComponentProps } from "react";

import { Button } from "@courriel/ui/button";

import { useFormContext } from "#/context.ts";
import { SubmitBlocked } from "#/submit-blocked.ts";

/** Stays enabled while the form is invalid: a disabled button is skipped by the keyboard and explains nothing. */
export function FormSubmitButton({
  children,
  variant,
  "aria-label": ariaLabel,
}: Pick<ComponentProps<typeof Button>, "aria-label" | "children" | "variant">) {
  const form = useFormContext();
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const blocked = use(SubmitBlocked);
  const reasonId = useId();

  return (
    <>
      {blocked === null ? null : (
        <p id={reasonId} className="text-muted-foreground text-sm">
          {blocked}
        </p>
      )}
      <Button
        type="submit"
        variant={variant}
        disabled={isSubmitting || blocked !== null}
        aria-label={ariaLabel}
        aria-describedby={blocked === null ? undefined : reasonId}
        focusableWhenDisabled
      >
        {children}
      </Button>
    </>
  );
}
