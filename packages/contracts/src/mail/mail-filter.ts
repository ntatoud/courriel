import { Schema } from "effect";

import { LabelName } from "#/mail/label-name.ts";
import { validationMessage } from "#/validation-message.ts";

const MAX_LENGTH = 200;
const MAX_FILTERS = 500;

// WARNING: Gmail ignores a search without a letter or a digit, and then finds every message.
const SEARCHABLE = /[\p{L}\p{N}]/u;

export const FilterWords = Schema.Trim.check(
  Schema.isPattern(SEARCHABLE, validationMessage("validation_required")),
  Schema.isMaxLength(
    MAX_LENGTH,
    validationMessage("validation_too_long", { max: MAX_LENGTH })
  )
);

const Words = Schema.NullOr(FilterWords);

/** Puts what matches every one of its words under `label`, and out of the inbox unless it `keepsInbox`. */
export const MailFilter = Schema.Struct({
  from: Words,
  keepsInbox: Schema.Boolean,
  label: LabelName,
  subject: Words,
  to: Words,
}).check(
  Schema.makeFilter(
    ({ from, subject, to }) => from !== null || subject !== null || to !== null,
    validationMessage("validation_required")
  )
);

/**
 * How far the filters went through the inbox: they leave alone what came before `since`, and the `seen` messages that
 * came after it, so one the User moves back to the inbox stays there.
 */
export const FilterProgress = Schema.Struct({
  seen: Schema.Array(
    Schema.Struct({ date: Schema.DateFromString, id: Schema.String })
  ),
  since: Schema.DateFromString,
});

export const FilterRun = Schema.Struct({
  filters: Schema.Array(MailFilter).check(
    Schema.isMinLength(1),
    Schema.isMaxLength(MAX_FILTERS)
  ),
  progress: FilterProgress,
});
