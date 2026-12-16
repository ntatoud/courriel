import { HttpApi, OpenApi } from "effect/http-api";

import { MailApi } from "#/mail/api.ts";
import { SystemApi } from "#/system/api.ts";

export class Api extends HttpApi.make("courriel")
  .add(MailApi, SystemApi)
  .prefix("/api")
  .annotateMerge(OpenApi.annotations({ title: "Courriel API" })) {}
