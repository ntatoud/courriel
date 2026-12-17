import { Schema } from "effect";

import { EmailAddress } from "#/mail/email-address.ts";
import { validationMessage } from "#/validation-message.ts";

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
  email: EmailAddress,
}) {}
