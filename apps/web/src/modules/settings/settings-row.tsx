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
  isWide = false,
  label,
}: {
  readonly children: ReactNode;
  readonly description: string;
  /** For a control that is a button, which no field names or describes: the `aria-describedby` it takes. */
  readonly descriptionId?: string;
  /** For a control that needs the whole width of the card: it goes under the words. */
  readonly isWide?: boolean;
  readonly label: string;
}) => (
  <Field>
    <SettingsRowText className={isWide ? "@xl:col-span-2" : undefined}>
      {descriptionId === undefined ? (
        <FieldLabel>{label}</FieldLabel>
      ) : (
        <FieldTitle>{label}</FieldTitle>
      )}
      <FieldDescription id={descriptionId}>{description}</FieldDescription>
    </SettingsRowText>
    <SettingsRowControl
      className={
        isWide ? "items-stretch @xl:col-span-2 @xl:items-stretch" : undefined
      }
    >
      {children}
    </SettingsRowControl>
  </Field>
);
