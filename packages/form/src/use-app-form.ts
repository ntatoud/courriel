import { createFormHook } from "@tanstack/react-form";

import { fieldContext, formContext } from "#/context.ts";
import { FormDescription } from "#/form-description.tsx";
import { FormField } from "#/form-field.tsx";
import { FormLabel } from "#/form-label.tsx";
import { FormPasswordField } from "#/form-password-field.tsx";
import { FormSelectField } from "#/form-select-field.tsx";
import { FormSubmitButton } from "#/form-submit-button.tsx";
import { FormTextField } from "#/form-text-field.tsx";
import { Form, FormDialogFooter } from "#/form.tsx";

const fieldComponents = {
  Description: FormDescription,
  Label: FormLabel,
  Password: FormPasswordField,
  Root: FormField,
  Select: FormSelectField,
  Text: FormTextField,
};

export type FieldComponents = typeof fieldComponents;

export const { useAppForm } = createFormHook({
  fieldComponents,
  fieldContext,
  formComponents: {
    DialogFooter: FormDialogFooter,
    Root: Form,
    SubmitButton: FormSubmitButton,
  },
  formContext,
});
