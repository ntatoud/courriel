import { Layer } from "effect";
import { HttpServer } from "effect/http";
import { HttpApiBuilder, HttpApiScalar } from "effect/http-api";

import { Api } from "@courriel/contracts/api";

import { MailModule } from "#/modules/mail/index.ts";
import { SystemModule } from "#/modules/system/index.ts";

const ApiRoutes = HttpApiBuilder.layer(Api, {
  openapiPath: "/api/openapi.json",
}).pipe(Layer.provide([MailModule, SystemModule]));

const DocsRoute = HttpApiScalar.layerCdn(Api, { path: "/api/docs" });

export const AppLayer = Layer.mergeAll(ApiRoutes, DocsRoute).pipe(
  Layer.provide(HttpServer.layerServices)
);
