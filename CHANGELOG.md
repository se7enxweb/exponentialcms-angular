# Changelog

## Unreleased

The first release on npm. The GitHub tag v1.0.0 marks an earlier state of this work and was never published
to npm; everything since the start of the package is listed here.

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
