import { HttpRouter } from "effect/http";
import { afterAll } from "vite-plus/test";

import { AppLayer } from "#/app.ts";
import { lazyWebHandler } from "#/web-handler.ts";

/**
 * The app as the host builds it (`src/handler.ts`), disposed after the file's
 * tests: its request handler.
 */
export const testApp = () => {
  const { handler, dispose } = lazyWebHandler(() =>
    HttpRouter.toWebHandler(AppLayer, { disableLogger: true })
  );

  afterAll(dispose);

  return handler;
};
