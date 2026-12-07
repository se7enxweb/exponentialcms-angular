# Maintainer guide

**What this is.** How `@exponentialcms/angular` is built, tested, documented and released. **When to use it.** Before
a pull request and before a release.

Quick example, the full local check that CI runs:

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples && npm pack --dry-run
```

## Architecture

```text
src/index.ts       the public API (re-exports only)
src/providers.ts   tokens, provideExponential, inject functions, queryKey, tag writing
test/              node:test with real @angular/core and a fake fetch
examples/          runnable examples; _mock/site.ts (the site), _mock/angular.ts (injector helpers)
scripts/           build, docs and examples tooling
docs/              these pages; api-reference.md is generated
```

Design rules:

- **Partial compilation for the components.** Providers are plain TypeScript (tokens, `makeEnvironmentProviders`,
  `inject()`). The two components (`ExpRichTextComponent`, `ExpImageComponent`) are compiled by `ngc` with
  `compilationMode: "partial"`, the format Angular libraries ship: the application's linker finishes them, so AOT
  and JIT applications both use them. `scripts/check-partial.mjs` (the last step of `npm run build`) fails when a
  component in `dist/` is not a partial declaration (`ɵɵngDeclareComponent`).
- **No HTML strings.** The rich text component renders the tree from its template; never `[innerHTML]`, never
  `bypassSecurityTrust*`.
- **Optional Angular services.** `TransferState`, `RESPONSE_INIT`, `PendingTasks`, `ApplicationRef` and
  `PLATFORM_ID` are injected optionally, so the package works in tests and without SSR.
- **Same key on both sides.** `queryKey()` must give the same key in the server and the browser; changing its format
  is a breaking change for applications deployed in two halves (old HTML, new bundle).
- **Never block the render.** Errors propagate; nothing is stored for a failed query; pending tasks are always
  released (`finally`).

## Build and scripts

| Script | Does |
|---|---|
| `npm run build` | ESM and CommonJS builds into `dist/` with `ngc` (partial compilation), then the partial-declaration check |
| `npm run typecheck`, `npm run lint` | tsc and ESLint |
| `npm test` | the unit tests, built with `ngc` (partial, like `dist/`); the components are rendered with `@angular/platform-server`, with `@angular/compiler` finishing the partial declarations |
| `npm run docs:api` | regenerates `docs/api-reference.md` from TSDoc |
| `npm run docs:check` | fails on a stale reference or an export without an `@example`; type-checks every TypeScript block of the README, the docs and the example READMEs against the built package |
| `npm run examples` | compiles and runs every example against the mock |

Doc blocks use the ambient names of `scripts/doc-globals.d.ts` (`client`, `injector`, `url`, `request`) and the module
shims of `scripts/doc-shims.d.ts` (`express`). Decorators compile as standard TypeScript decorators. Never put
`@Component` inside a TSDoc `@example`: an unquoted `@` there starts a new tag (the generator refuses such examples).

## CI

`ci.yml`: lint, typecheck, test, build, docs:check, examples, pack on Node 20, 22 and 24. `live.yml`: a daily smoke
test against a live site (the built package loads; the client reads the site).

## Adding things

- **An option**: add it to `ExponentialAngularOptions` with its default in the comment, to the `EXPONENTIAL_OPTIONS`
  default factory and to `provideExponential()`; document it in [configuration.md](configuration.md); show it in an
  example.
- **A new inject function**: export it from `index.ts` with TSDoc and an `@example`; add an example directory.
- **A new datatype or field of the server**: nothing to do here. The package is schema-agnostic; types come from
  `@exponentialcms/codegen`, value formats from `@exponentialcms/datatypes`.
- **Regenerating from the schema**: not applicable; regenerate your application's types with codegen when
  `schemaHash` changes.

## Release checklist

A published version is permanent: never move a tag or re-publish a version; fix mistakes in the next one.

1. Pick the version by [upgrading.md](upgrading.md); check existing tags (`git tag -l 'v*' --sort=version:refname`)
   and npm versions.
2. Update `version` and the `CHANGELOG.md` heading in one commit.
3. Full check on a clean checkout; CI green on `main`.
4. `npm pack` and inspect: `dist/`, `src/`, `docs/`, README, LICENSE, CHANGELOG.
5. A maintainer tags, publishes and writes the GitHub release.
