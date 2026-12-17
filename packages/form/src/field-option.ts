import type { ReactNode } from "react";

export interface FieldOption {
  readonly value: string;
  readonly label: string;
}

export interface SelectOption extends FieldOption {
  /** Drawn before the label, in the list and once chosen. */
  readonly icon?: ReactNode;
}
