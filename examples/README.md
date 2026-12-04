# Examples

**What this is.** Runnable programs that cover every export of `@exponentialcms/angular`, with real `@angular/core`
injectors and the mock site of [`_mock/site.ts`](_mock/site.ts). Each asserts its results and runs in CI. **When to
use it.** Copy the one closest to your need.

Quick example, run them all:

```bash
npm ci && npm run build && npm run examples
```

Run one by number: `npm run examples -- 04`.

| # | Example | Shows |
|---|---|---|
| 01 | [provide-and-inject](01-provide-and-inject/) | `provideExponential` (options, client, factory), `injectExponential`, `EXPONENTIAL_CLIENT`, `EXPONENTIAL_OPTIONS` |
| 02 | [queries-in-the-browser](02-queries-in-the-browser/) | `injectExponentialQuery`, `ExponentialQuery`, errors |
| 03 | [server-render](03-server-render/) | TransferState, `RESPONSE_INIT` tags, pending tasks, failures |
| 04 | [hydration](04-hydration/) | `injectTransferredAnswer`, reading until stable, then asking the site |
| 05 | [cache-tag-options](05-cache-tag-options/) | `ExponentialAngularOptions`: `cacheTagHeader`, `maxCacheTags`, `transferState` |
| 06 | [query-keys](06-query-keys/) | `queryKey` and its edge cases |
| 07 | [revalidation-route](07-revalidation-route/) | purging tagged pages from a webhook route |
| 08 | [several-clients](08-several-clients/) | a child injector with another siteaccess |

What is real and what is a stand-in: `@angular/core` (injectors, tokens, `TransferState`, `RESPONSE_INIT`) is real;
the render itself (`@angular/platform-server`, `@angular/ssr`) is not installed, so
[`_mock/angular.ts`](_mock/angular.ts) provides what a render would: `PLATFORM_ID`, a `RESPONSE_INIT` object, counting
`PendingTasks`, a controllable `ApplicationRef`, and the hand-over of `TransferState` to the browser.
