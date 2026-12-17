import { Schema } from "effect";
import { HttpApiSchema } from "effect/http-api";

import { agentErrors } from "#/mail/api.ts";

const UNAVAILABLE = 503;

const PageNotReady = Schema.TaggedStruct("PageNotReady", {});

/** Why an agent gets nothing of the signatures and filters, which the page keeps: `PageNotReady` when no window answers in time. */
export const pageErrors = [
  ...agentErrors,
  PageNotReady.pipe(HttpApiSchema.status(UNAVAILABLE)),
] as const;
