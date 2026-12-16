import { defineConfig } from "vite-plus";

import lint from "./oxlint.config.ts";

export default defineConfig({
  lint,
  test: { isolate: false },
});
