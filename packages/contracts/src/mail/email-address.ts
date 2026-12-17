import { Schema, SchemaTransformation } from "effect";

import { validationMessage } from "#/validation-message.ts";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

/** The address of an account, in lower case: however it is typed, it names the same account. */
export const EmailAddress = Schema.String.check(
  Schema.isPattern(EMAIL, validationMessage("validation_email_invalid"))
).pipe(Schema.decodeTo(Schema.String, SchemaTransformation.toLowerCase()));
