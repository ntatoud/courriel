import type { Schema } from "effect";

/**
 * The messages a check of a contract fails with, by their key in the catalog of `@courriel/i18n`, with the values each
 * one shows (`undefined`: none). A contract names its message and never words it: the server sends no display text,
 * and the web app words it in the current Language.
 */
export interface ValidationMessages {
  readonly validation_email_invalid: undefined;
  readonly validation_https_link: undefined;
  readonly validation_link: undefined;
  readonly validation_required: undefined;
  readonly validation_too_long: { readonly max: number };
  readonly validation_too_short: { readonly min: number };
}

export type ValidationKey = keyof ValidationMessages;

/** The `message` of a check is the key; `messageParams` carries the values the message shows. */
export interface ValidationAnnotations<Key extends ValidationKey> {
  readonly message: Key;
  readonly messageParams?: ValidationMessages[Key];
}

/** The annotations of a check that fails with the message `key`: `Schema.isNonEmpty(validationMessage("..."))`. */
export const validationMessage = <Key extends ValidationKey>(
  key: Key,
  ...[params]: ValidationMessages[Key] extends undefined
    ? []
    : [params: ValidationMessages[Key]]
) =>
  (params === undefined
    ? { message: key }
    : {
        message: key,
        messageParams: params,
      }) satisfies Schema.Annotations.Filter & ValidationAnnotations<Key>;
