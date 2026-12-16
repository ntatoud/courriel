import { Schema } from "effect";
import {
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
  OpenApi,
} from "effect/http-api";

import { MailCredentials } from "#/mail/credentials.ts";
import {
  MailCredentialsRefused,
  MailNotConnected,
  MailUnreachable,
  MessageNotFound,
} from "#/mail/errors.ts";
import { MessagePage } from "#/mail/message-page.ts";
import { Message } from "#/mail/message.ts";

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
const BAD_GATEWAY = 502;

const refused = MailCredentialsRefused.pipe(HttpApiSchema.status(FORBIDDEN));
const unreachable = MailUnreachable.pipe(HttpApiSchema.status(BAD_GATEWAY));

const readErrors = [
  MailNotConnected.pipe(HttpApiSchema.status(UNAUTHORIZED)),
  refused,
  unreachable,
] as const;

const PositiveFromString = Schema.FiniteFromString.check(
  Schema.isInt(),
  Schema.isGreaterThan(0)
);

export class MailApi extends HttpApiGroup.make("mail")
  .add(
    HttpApiEndpoint.get("account", "/account", {
      success: Schema.Struct({ email: Schema.NullOr(Schema.String) }),
    }).annotateMerge(
      OpenApi.annotations({
        description: "The connected Gmail address, `null` without one.",
      })
    ),
    HttpApiEndpoint.post("connect", "/account", {
      error: [refused, unreachable],
      payload: MailCredentials,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "Checks the credentials with Gmail, then keeps them in an HttpOnly cookie: the server stores nothing.",
      })
    ),
    HttpApiEndpoint.delete("disconnect", "/account").annotateMerge(
      OpenApi.annotations({ description: "Forgets the connected account." })
    ),
    HttpApiEndpoint.get("messages", "/messages", {
      error: readErrors,
      query: { page: PositiveFromString },
      success: MessagePage,
    }).annotateMerge(
      OpenApi.annotations({
        description:
          "A page of every message but those in Spam and Trash, the newest first.",
      })
    ),
    HttpApiEndpoint.get("message", "/messages/:uid", {
      error: [
        ...readErrors,
        MessageNotFound.pipe(HttpApiSchema.status(NOT_FOUND)),
      ],
      params: { uid: PositiveFromString },
      success: Message,
    }).annotateMerge(
      OpenApi.annotations({
        description: "One message, with its body. Reading it changes no flag.",
      })
    )
  )
  .prefix("/mail") {}
