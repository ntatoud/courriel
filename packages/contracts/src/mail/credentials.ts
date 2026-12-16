import { Schema } from "effect";

import { validationMessage } from "#/validation-message.ts";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

/** Gmail refuses the account's own password over IMAP: `appPassword` is one Google generates for an app. */
export class MailCredentials extends Schema.Class<
  MailCredentials,
  { readonly brand: unique symbol }
>("MailCredentials")({
  appPassword: Schema.RedactedFromValue(
    Schema.String.check(
      Schema.isNonEmpty(validationMessage("validation_required"))
    )
  ),
  email: Schema.String.check(
    Schema.isPattern(EMAIL, validationMessage("validation_email_invalid"))
  ),
}) {}
