# apps/server

Effect 4 `HttpApi` app. It has no listener of its own: `apps/web` mounts its handler on `/api/$`.

## Modules

Every feature is a module in `src/modules/<name>/`, and its `index.ts` is its only interface: code outside the module imports `#/modules/<name>/index.ts`, never a file inside it (the `courriel/module-boundaries` lint rule enforces it). The contract lives apart, in `packages/contracts`, since the web app imports it too; it imports only browser-safe code.

```
src/modules/<name>/
  index.ts           <Name>Module, the Layer of its endpoints
  lib/               hidden: only the module's own files import it
    service.ts         the service, a Context.Service, its type inferred from its make
    handlers.ts        thin handlers
  index.test.ts      tests through the endpoints
```

To add one, copy `src/modules/system`:

1. In `packages/contracts/src/<name>/`: the schemas and the `HttpApiGroup`, `.add`ed in `packages/contracts/src/api.ts`. An error an endpoint declares is a `Schema.TaggedStruct` with its status set on the endpoint. Paths are relative; `/api` is the `Api` prefix.
2. `lib/service.ts`, when the module holds logic: write `Context.Service<X>()(id, { make })` and type the parameters inline in `make`, never an interface beside it (`courriel/inferred-services`).
3. `lib/handlers.ts`: one handler per endpoint, calling the service or a function of `lib/` over its connection.
4. `index.ts`: export `<Name>Module`, the handlers with the service's Layer provided, and add it to `ApiRoutes` in `src/app.ts`.
5. `index.test.ts`: `const handler = testApp()` from `#/test/harness.ts`, with plain `Request`s. Test the module at its endpoints, never its `lib/`. `courriel/prefer-shared-helpers` refuses `HttpRouter.toWebHandler` in a test and a local declaration under a helper's name.

## Conventions

- Read environment variables in one place, `src/env.ts` (to create with the first one), through Effect's `Config`, never `process.env`.
- Import through the `#/` subpath import, with its `.ts` extension, or another package's exports.
- `effect/http` and `effect/http-api` are unstable in Effect 4; import from those subpaths, not `@effect/platform`.
- The `@effect/tsgo` lint rules only run through the patched toolchain the root `prepare` script installs, or `effect-tsgo vp check`.
