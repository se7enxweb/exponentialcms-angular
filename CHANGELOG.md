# Changelog

## 1.0.3 (2026-12-10)

- Updated: Published from GitHub Actions with npm provenance: the package page on npmjs.com links the commit
  and the workflow run that built this version. The code is the same as in 1.0.2.

## 1.0.2 (2026-12-09)

The first release on npm. The GitHub tag v1.0.0 marks an earlier state of this work and was never published
to npm; everything since the start of the package is listed here.

- Added: the entry point `@exponentialcms/angular/components` with `ExpRichTextComponent` (`<exp-rich-text>`), a
  standalone component that renders a rich text field from the
  parsed tree of `@exponentialcms/richtext` without inserting any HTML string: safe link addresses only, `rel` on
  `_blank` links, the server's `links`, a heading offset kept within h1 to h6, and templates for links, embeds and
  custom tags. It replaces the earlier advice to bind `toHtml()` to `[innerHTML]`.
- Added: `ExpImageComponent` (`<exp-image>`), an `<img>` of an image alias with width, height, `srcset`/`sizes`,
  `loading="lazy"` by default and `decoding="async"`, built on the client's `imageAttributes()`.
- Updated: The build compiles with `ngc` in partial mode (Angular's library format), so AOT applications use the
  components as they are; the build fails when a component in `dist/` is not a partial declaration. TypeScript 6.0
  is the development compiler (what `@angular/compiler-cli` 22 needs); `@angular/common` and
  `@exponentialcms/richtext` are new peer dependencies.
- Updated: The README follows the common structure of the packages (install, quick start, API reference,
  configuration, errors, runtime compatibility with what CI really tests, security, related packages), and
  `docs/rich-text-and-images.md` documents the components.
- Updated: The license expression is `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`, in that order everywhere.
  LICENSING.md explains the choice, the texts are in the root (LICENSE-*) and in LICENSES/ with REUSE.toml, so
  GitHub and npm both detect the licenses.
- Added: CONTRIBUTING.md, and the release workflow: a tag `v<version>` on main publishes the package to npm with
  provenance after the release gates (metadata, license, docs, npm pack contents, publint, Are the types wrong?).
- Updated: A page that is private, no-store, sets a cookie or is not 2xx is never tagged; one that sets a cookie is made
  private with `Vary: Cookie`, and a private one keeps no CDN cache header.
- Added: `cacheTagPrefix`, and the 16 000-character limit of the tag header (past it, `ez-all` only, as past
  `maxCacheTags`); tags that are not plain names are left out.
- Updated: `maxCacheTags` must be a positive integer (`NaN` no longer switches the limit off), and `queryKey()` keys a
  `Date` by its ISO string instead of giving every date the same key.
- Updated: documentation: a guide per topic, deep dives on providers, TransferState and revalidation, an API reference
  generated from TSDoc with an example for every export, and 8 runnable examples with real `@angular/core`; CI
  type-checks every code block of the documentation and runs the examples.
- Added: `provideExponential()`, `injectExponential()`, `injectExponentialQuery()` (a pending task on the server,
  TransferState on the server and in
  the browser, the purge tags of a server-rendered page through `RESPONSE_INIT`), `injectTransferredAnswer()`,
  `queryKey()`.
