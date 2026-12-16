import { ConfigProvider, Layer } from "effect";
import { HttpRouter } from "effect/http";
import { afterAll } from "vite-plus/test";

import { AppLayer } from "#/app.ts";
import { lazyWebHandler } from "#/web-handler.ts";

/**
 * The app as the host builds it (`src/handler.ts`), with `env` as its
 * environment, disposed after the file's tests: its request handler.
 */
export const testApp = (env: Readonly<Record<string, string>> = {}) => {
  const { handler, dispose } = lazyWebHandler(() =>
    HttpRouter.toWebHandler(
      AppLayer.pipe(
        Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown(env)))
      ),
      { disableLogger: true }
    )
  );

  afterAll(dispose);

  return handler;
};
