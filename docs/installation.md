# Installation

**What this is.** How to add `@exponentialcms/angular` to an Angular project with each package manager, which versions
work together, and what the module formats mean for Angular builds. **When to use it.** Setting up a project.

Quick example:

```bash
npm install @exponentialcms/client @exponentialcms/angular
```

## Package managers

| Tool | Command |
|---|---|
| npm | `npm install @exponentialcms/client @exponentialcms/angular` |
| pnpm | `pnpm add @exponentialcms/client @exponentialcms/angular` |
| Yarn | `yarn add @exponentialcms/client @exponentialcms/angular` |
| Bun | `bun add @exponentialcms/client @exponentialcms/angular` |
| Deno | `deno add npm:@exponentialcms/client npm:@exponentialcms/angular` (Angular CLI projects usually run on Node) |

`@angular/core` (19 or later) and `@exponentialcms/client` are **peer dependencies**: your application provides them,
so there is exactly one copy of each. The package has no runtime dependencies of its own.

### Before the first npm release

Until 1.0.0 is on the npm registry, install both from GitHub. Both build themselves on install (`prepare`):

```bash
npm install github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-angular
pnpm add github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-angular
yarn add @exponentialcms/client@github:se7enxweb/exponentialcms-client @exponentialcms/angular@github:se7enxweb/exponentialcms-angular
bun add github:se7enxweb/exponentialcms-client github:se7enxweb/exponentialcms-angular
```

Pin commits for reproducible builds (`github:se7enxweb/exponentialcms-angular#<commit>`).

## Versions

| | Supported | Tested in CI |
|---|---|---|
| `@angular/core`, `@angular/common` | 19 and later | 22.3 (the development dependency) |
| Angular SSR (`@angular/ssr`) with `AngularAppEngine` | 19 and later | no (the examples use real `@angular/core` with stand-ins for the render) |
| zoneless applications | yes (pending tasks) | yes, through the pending-task behavior |
| Node.js | 20.19+, 22.12+, 24 | 20, 22, 24 |
| TypeScript | 5.x, 6.x | 6.0 |
| `@exponentialcms/client` | 1.x | a pinned commit of the client |
| Browsers | what your Angular version supports | no |

## Module formats

| Import | Resolves to |
|---|---|
| `import ... from '@exponentialcms/angular'` | `dist/esm/index.js` (what the Angular CLI's esbuild builder uses) |
| `import ... from '@exponentialcms/angular/components'` | `dist/esm/components.js`: the two components, partial-compiled; your build's linker (or `@angular/compiler` in JIT) finishes them |
| `require('@exponentialcms/angular')` | `dist/cjs/index.js`; it `require`s `@angular/core`, which is ESM only, so it needs Node's `require(esm)` (20.19+, 22.12+) |

The providers are plain TypeScript. The components are compiled by `ngc` in partial mode (Angular's library
format): the linker of your application's build finishes them, so AOT and JIT applications both use them, and no
`ngcc` is involved. The package is marked `sideEffects: false`.

## TypeScript settings

The defaults of a new Angular project work. The types need `lib` with `DOM` (for `ResponseInit` and `Headers`), which
Angular projects already have.

## Checking the installation

```bash
node --input-type=module -e "import('@exponentialcms/angular').then(m => console.log(m.queryKey('{ a }')))"
```

## Related packages

| Package | Adds |
|---|---|
| `@exponentialcms/client` | the client itself: mutations, persisted queries, webhooks, CDN helpers |
| `@exponentialcms/richtext` | the rich text parser `ExpRichTextComponent` uses (a peer dependency) |
| `@exponentialcms/codegen` | TypeScript types of the site's classes |
| `@exponentialcms/node` | Express integration for the server that hosts Angular SSR |
