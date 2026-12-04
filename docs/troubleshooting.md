# Troubleshooting

**What this is.** Symptoms, causes and fixes for `@exponentialcms/angular`. **When to use it.** Something does not
work and the error does not say why.

Quick example, check what the integration sees:

```ts
import { PLATFORM_ID, TransferState, inject, runInInjectionContext } from '@angular/core';
import { EXPONENTIAL_OPTIONS } from '@exponentialcms/angular';

runInInjectionContext(injector, () => {
  console.log(inject(PLATFORM_ID), inject(EXPONENTIAL_OPTIONS), inject(TransferState, { optional: true })?.isEmpty);
});
```

| Symptom | Cause | Fix |
|---|---|---|
| `NG0203: inject() must be called from an injection context` | `injectExponentialQuery()` called in `ngOnInit`, a callback, or module code | call it in a field initializer or the constructor; call the returned function later |
| `No provider found for InjectionToken ExponentialClient` | no `provideExponential()` | add it to `app.config.ts` (and to `TestBed`) |
| the browser sends every query again after a server render | different query text or variables in the browser; `transferState: false`; or the read happened after the app became stable | share the query constants; read early (field initializer); check `queryKey()` on both sides |
| hydration flickers or Angular warns about hydration mismatch | the component starts empty and fills in after a Promise | start the signal with `injectTransferredAnswer()` |
| the server render does not wait for the query | the call went through `injectExponential()` directly (not tracked) | use the query function, or add a `PendingTasks` task yourself |
| pages carry no `Cache-Tag` | prerendered route, `CommonEngine`, or client rendering: no `RESPONSE_INIT` | render the route on demand (`RenderMode.Server` with `AngularAppEngine`) |
| the tag header is `ez-all` only | more distinct tags than `maxCacheTags` on the page | raise it if your CDN allows, or show less on one page |
| tags joined with commas on Fastly | `cacheTagHeader` is not `Surrogate-Key` | set `cacheTagHeader: 'Surrogate-Key'` |
| `require('@exponentialcms/angular')` fails with `ERR_REQUIRE_ESM` | Node older than 20.19 / 22.12 | upgrade Node, or use `import` |
| CORS errors in the browser | the site does not allow your origin | `rest.ini [CorsSettings]` of the siteaccess |
| a personal page is served to other visitors | the page was not marked private before its queries ran, so it was tagged and cached | set `Cache-Control: private, no-store` before the queries run (see [caching.md](caching.md#private-pages)) |
| `TypeError: maxCacheTags is a positive integer` | `maxCacheTags` is `NaN`, `0`, a fraction or `Infinity` | pass a whole number of 1 or more |
| `TypeError: a cache tag prefix holds ...` | `cacheTagPrefix` has a space or another character a CDN header cannot carry | letters, digits, `_ . -` only |

For errors of the requests themselves (`ExponentialGraphQLError` and others), see
[errors-and-retries.md](errors-and-retries.md) and the client's troubleshooting page.
