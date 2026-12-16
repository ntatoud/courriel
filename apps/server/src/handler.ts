import { HttpRouter } from "effect/http";

import { AppLayer } from "#/app.ts";
import { lazyWebHandler } from "#/web-handler.ts";

export const { handler, dispose } = lazyWebHandler(() =>
  HttpRouter.toWebHandler(AppLayer)
);
