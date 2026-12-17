import type {
  ValidationKey,
  ValidationMessages,
} from "@courriel/contracts/validation-message";

import { m } from "#/paraglide/messages.js";

export type MessageParams = Readonly<Record<string, string | number>>;

type ValidationWording = {
  readonly [Key in ValidationKey]: (params: ValidationMessages[Key]) => string;
};

const validationWording: ValidationWording = {
  validation_email_invalid: m.validation_email_invalid,
  validation_https_link: m.validation_https_link,
  validation_link: m.validation_link,
  validation_required: m.validation_required,
  validation_too_long: m.validation_too_long,
  validation_too_short: m.validation_too_short,
};

const isValidationKey = (message: string): message is ValidationKey =>
  Object.hasOwn(validationWording, message);

const word = (key: ValidationKey, params: MessageParams | undefined) => {
  // SAFETY: `schemaFormOptions` passes the `messageParams` that `validationMessage` annotated with this key.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- see SAFETY
  const wording = validationWording[key] as (
    params: MessageParams | undefined
  ) => string;

  return wording(params);
};

/**
 * Words the key a contract check names (`validationMessage`), with the values it shows, in the current Language;
 * text already worded, such as a `SubmitFailedError`'s, stays as it is.
 */
export const resolveMessage = (message: string, params?: MessageParams) =>
  isValidationKey(message) ? word(message, params) : message;
