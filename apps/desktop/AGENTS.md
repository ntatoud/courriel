# apps/desktop

The Electron app. Its main process runs the build of `apps/web`, API included, and opens no port: it answers `https://courriel.localhost` itself (`src/serve-app.ts`). In dev the window loads the Vite dev server instead.

- The origin is an intercepted `https` one, not a custom scheme: Chromium keeps no cookie on a custom scheme, and the Preferences live in cookies.
- An intercepted request comes without its cookies, and Chromium ignores the `Set-Cookie` of its answer: an endpoint that sets a cookie needs `src/main.ts` to store it in the session first.
- Everything is bundled in `dist/`, so a package goes in `devDependencies`. A native module cannot be bundled: it needs `dependencies`, an exception in `vite.config.ts`, and the `files` of `electron-builder.yml`.
- The page gets no Node and no preload. Web code that must act apart in the app asks `isDesktop` (`apps/web/src/modules/desktop/`).
- Import `electron` in thin files only: tests run in Node, without it.
