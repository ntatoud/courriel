import { Schema } from "effect";

import { validationMessage } from "#/validation-message.ts";

const MAX_LENGTH = 225;

/** The full path of a label, a `/` between a label and those under it. Gmail takes no longer one. */
export const LabelName = Schema.Trim.check(
  Schema.isNonEmpty(validationMessage("validation_required")),
  Schema.isMaxLength(
    MAX_LENGTH,
    validationMessage("validation_too_long", { max: MAX_LENGTH })
  )
);
