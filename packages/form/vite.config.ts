import tailwindcss from "@tailwindcss/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

import { testBrowser } from "@courriel/ui/testing/browser";

export default defineConfig({
  plugins: [tailwindcss(), viteReact({ compiler: true })],
  test: {
    browser: testBrowser,
    fileParallelism: false,
    include: ["src/**/*.test.tsx"],
    sequence: { shuffle: true },
    setupFiles: ["@courriel/ui/globals.css"],
  },
});
