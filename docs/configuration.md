# Configuration reference

**What this is.** Every option of `@exponentialcms/angular`: the arguments of `provideExponential()`, the
integration's options, the injection tokens, and the parameters of every function. **When to use it.** Whenever you
set something and want to know exactly what it does.

Quick example, every option set:

```ts
import { type ApplicationConfig } from '@angular/core';
import { provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideExponential(
      { url: 'https://www.example.com', siteaccess: 'site', timeoutMs: 10_000 }, // createClient() options
      { cacheTagHeader: 'Surrogate-Key', maxCacheTags: 300, cacheTagPrefix: 'blog-', transferState: true },
    ),
  ],
};
```

## `provideExponential(client, options?)`

| Parameter | Type | Default | Description |
|---|---|---|---|
| `client` | `ExponentialClient \| ClientOptions \| (() => ExponentialClient)` | (required) | The client, the options of `createClient()`, or a factory. A factory runs in an injection context and may `inject()`. An object with `execute` and `request` functions is taken as a client. |
| `options` | `ExponentialAngularOptions` | `{}` | See below. |

Returns `EnvironmentProviders` for `EXPONENTIAL_CLIENT` and `EXPONENTIAL_OPTIONS`. Use it in
`ApplicationConfig.providers`, a route's `providers`, or `createEnvironmentInjector()`.

| `client` given as | When the client is made | One per |
|---|---|---|
| `ClientOptions` | the first time it is injected (`useFactory`) | injector that has the provider |
| `ExponentialClient` | already made | (shared instance) |
| factory | the first time it is injected | injector that has the provider |

For `ClientOptions`, every option of `createClient()` applies: `url` (required), `siteaccess`, `auth`,
`acceptLanguage`, `headers`, `timeoutMs`, `retry`, `fetch`, `middleware`. See the client's configuration reference.

## Integration options (`ExponentialAngularOptions`)

| Option | Type | Default | Description |
|---|---|---|---|
| `cacheTagHeader` | `string` | `'Cache-Tag'` | The response header of a server-rendered page that receives the cache tags. `Surrogate-Key` (any case) is joined with spaces; every other name with commas. |
| `maxCacheTags` | `number` | `500` | The most distinct tags one page names. Above it, or when the header would pass 16 000 characters, the header is `ez-all` for the rest of that response. A positive integer: `NaN`, `0`, `2.5` or `Infinity` throw a `TypeError` in `provideExponential()`. |
| `cacheTagPrefix` | `string` | `''` | Put in front of every tag (several sites in one CDN zone; use the same prefix in the webhook receiver's `tagPrefix`). Letters, digits, `_ . -` only; anything else throws a `TypeError`. |
| `transferState` | `boolean` | `true` | Keep answers in `TransferState` on the server and read them in the browser. `false` switches both off. |

Typical header names:

| CDN | `cacheTagHeader` |
|---|---|
| Cloudflare | `Cache-Tag` (default) |
| Fastly | `Surrogate-Key` |
| Netlify | `Netlify-Cache-Tag` |
| Akamai | `Edge-Cache-Tag` (128 characters per tag at most; this package does not check lengths) |
| a proxy that reads Exponential's own header | `X-Exponential-Cache-Tags` (joined with commas here, which that header also accepts) |

## Injection tokens

| Token | Type | Provided by | Default |
|---|---|---|---|
| `EXPONENTIAL_CLIENT` | `InjectionToken<ExponentialClient>` | `provideExponential()` | none: injecting it without a provider fails |
| `EXPONENTIAL_OPTIONS` | `InjectionToken<Required<ExponentialAngularOptions>>` | `provideExponential()`; also `providedIn: 'root'` | `{ cacheTagHeader: 'Cache-Tag', maxCacheTags: 500, cacheTagPrefix: '', transferState: true }` in the root injector |

Angular tokens the package reads (all optional unless noted):

| Token | Used for |
|---|---|
| `PLATFORM_ID` | `'server'` switches on the server behavior; anything else is the browser |
| `TransferState` | keeping and reading answers |
| `RESPONSE_INIT` | the page's response headers (server, on-demand rendering only) |
| `PendingTasks` | holding the server render open while a request runs |
| `ApplicationRef` | `whenStable()`: when to forget transferred answers in the browser |

## Functions

| Function | Parameters | Returns |
|---|---|---|
| `injectExponential()` | none | the `ExponentialClient` |
| `injectExponentialQuery()` | none | `ExponentialQuery`: `(document, variables?) => Promise<TData>` |
| `injectTransferredAnswer(document, variables?)` | the query text (or `TypedDocument`) and variables | the server's data, or `undefined` |
| `queryKey(document, variables?)` | as above | `exp:<hash>:<hash>` |

The query function takes no third argument: no `signal`, `allowPartial`, `method` or headers. Use the client
(`injectExponential()`) when you need those, and note that such calls are not kept in `TransferState`.

## Environment variables

The package reads none. Pass values into `provideExponential()` from your configuration, for example from
`process.env` in `server.ts` and from build-time environment files in the browser.
