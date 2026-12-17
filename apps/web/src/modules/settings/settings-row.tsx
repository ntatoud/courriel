import type { ReactNode } from "react";

import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@courriel/ui/field";
import {
  SettingsRowControl,
  SettingsRowText,
} from "@courriel/ui/settings-card";

/** A setting: its name and what it does, then its control, which the field names and describes. */
export const SettingsRow = ({
  children,
  description,
  descriptionId,
  label,
}: {
  readonly children: ReactNode;
  readonly description: string;
  /** For a control that is a button, which no field names or describes: the `aria-describedby` it takes. */
  readonly descriptionId?: string;
  readonly label: string;
}) => (
  <Field>
    <SettingsRowText>
      {descriptionId === undefined ? (
        <FieldLabel>{label}</FieldLabel>
      ) : (
        <FieldTitle>{label}</FieldTitle>
      )}
      <FieldDescription id={descriptionId}>{description}</FieldDescription>
    </SettingsRowText>
    <SettingsRowControl>{children}</SettingsRowControl>
  </Field>
);
