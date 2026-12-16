import { HttpApi, OpenApi } from "effect/http-api";

import { SystemApi } from "#/system/api.ts";

export class Api extends HttpApi.make("courriel")
  .add(SystemApi)
  .prefix("/api")
  .annotateMerge(OpenApi.annotations({ title: "Courriel API" })) {}
