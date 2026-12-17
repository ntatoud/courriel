import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";

import { readErrors } from "#/mail/api.ts";
import { EmailAddress } from "#/mail/email-address.ts";
import { MailFilter } from "#/mail/mail-filter.ts";
import { pageErrors } from "#/page-errors.ts";

const FORBIDDEN = 403;

/** Why an agent's change of a filter is not kept, before or after the User is asked. */
export const FilterRefused = Schema.TaggedStruct("FilterRefused", {
  reason: Schema.Literals([
    "AccountUnknown",
    "FilterChanged",
    "FilterUnknown",
    "LabelUnknown",
    "NoRoom",
  ]),
});

const id = Schema.String;

export const AccountFilters = Schema.Struct({
  filters: Schema.Array(Schema.Struct({ filter: MailFilter, id })),
});

export const FilterChange = Schema.Union([
  Schema.TaggedStruct("Create", { filter: MailFilter }),
  Schema.TaggedStruct("Update", { filter: MailFilter, id }),
  Schema.TaggedStruct("Delete", { id }),
]);

const errors = [
  ...pageErrors,
  FilterRefused.pipe(HttpApiSchema.status(FORBIDDEN)),
] as const;

const query = { account: EmailAddress };

export class AgentFiltersApi extends HttpApiGroup.make("filters")
  .add(
    HttpApiEndpoint.get("list", "/filters", {
      error: errors,
      query,
      success: AccountFilters,
    }).annotateMerge(
      OpenApi.annotations({ description: "The filters of the account." })
    ),
    HttpApiEndpoint.post("change", "/filters", {
      error: [...errors, ...readErrors],
      payload: FilterChange,
      query,
      success: AccountFilters,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Adds, replaces or deletes a filter once the User approves it, and gives back those of the account.",
      })
    )
  )
  .prefix("/agent") {}
