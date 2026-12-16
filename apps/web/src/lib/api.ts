import { Context, Effect, Layer, ManagedRuntime } from "effect";
import { FetchHttpClient } from "effect/http";
import { HttpApiClient } from "effect/http-api";

import { Api } from "@courriel/contracts/api";
import { makeHttpApiProcedures } from "@courriel/effect-query";

class ApiClient extends Context.Service<
  ApiClient,
  HttpApiClient.ForApi<typeof Api>
>()("@courriel/web/ApiClient") {
  static readonly layer = Layer.effect(ApiClient, HttpApiClient.make(Api)).pipe(
    Layer.provide(FetchHttpClient.layer)
  );
}

/**
 * TanStack Query options for every endpoint of `Api`, e.g.
 * `useQuery(api.health.queryOptions())`. A failed call rejects with
 * the endpoint's typed error.
 */
export const api = makeHttpApiProcedures(Api, {
  client: Effect.service(ApiClient),
  runtime: ManagedRuntime.make(ApiClient.layer),
});
