import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";

import { Api } from "#/api.ts";
import { agentErrors } from "#/mail/api.ts";
import { EmailAddress } from "#/mail/email-address.ts";

const FORBIDDEN = 403;
const UNAVAILABLE = 503;

/** Why an agent's signature is not kept, before or after the User is asked. */
export const SignatureRefused = Schema.TaggedStruct("SignatureRefused", {
  reason: Schema.Literals([
    "AccountUnknown",
    "ImageNew",
    "ImageUnknown",
    "NoRoom",
    "SignatureChanged",
    "TooLarge",
    "TooLong",
  ]),
});

/** The window of the desktop app, which keeps the signatures, is not there or did not answer in time. */
export const PageNotReady = Schema.TaggedStruct("PageNotReady", {});

const Markdown = Schema.Struct({ markdown: Schema.String });

const Html = Schema.Struct({ html: Schema.String });

/** A signature as it is written: in Markdown, or in HTML when it has a layout of its own. */
export const SignatureSource = Schema.Union([Markdown, Html]);

const errors = [
  ...agentErrors,
  SignatureRefused.pipe(HttpApiSchema.status(FORBIDDEN)),
  PageNotReady.pipe(HttpApiSchema.status(UNAVAILABLE)),
] as const;

const query = { account: EmailAddress };

class SignatureApi extends HttpApiGroup.make("signature")
  .add(
    HttpApiEndpoint.get("read", "/signature", {
      error: errors,
      query,
      success: SignatureSource,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "The signature, as Markdown, or as HTML when it was written so.",
      })
    ),
    HttpApiEndpoint.post("set", "/signature", {
      error: errors,
      payload: SignatureSource,
      query,
      success: SignatureSource,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Replaces the signature once the User approves it, and gives it back as it is kept.",
      })
    )
  )
  .prefix("/agent") {}

/** What the desktop app answers an agent: the API, as far as its gate goes, and the signatures, which no server has. */
export const AgentApi = Api.add(SignatureApi);
