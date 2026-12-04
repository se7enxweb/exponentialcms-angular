# Authentication

**What this is.** How the client provided by `@exponentialcms/angular` signs in, which credentials belong where in an
Angular application (browser bundle, server render, build), and per-visitor tokens. **When to use it.** Before reading
anything the role *Anonymous* may not read.

Quick example, anonymous in the browser and a key only on the server:

```ts
import { InjectionToken, inject } from '@angular/core';
import { apiKey, createClient } from '@exponentialcms/client';
import { provideExponential } from '@exponentialcms/angular';

// provided in app.config.server.ts only, from process.env: never reaches the browser bundle
export const SERVER_KEY = new InjectionToken<string | null>('SERVER_KEY');

export const exponential = provideExponential(() => {
  const key = inject(SERVER_KEY, { optional: true });
  return createClient({ url: 'https://www.example.com', siteaccess: 'site', ...(key ? { auth: apiKey(key) } : {}) });
});
```

## The rule

Everything in an Angular application's browser bundle is public. A personal API key there is a leaked key. This
package does no signing in itself: it uses the `auth` of the client you provide.

| Where it runs | Credentials | How |
|---|---|---|
| browser, public pages | none (anonymous) | `provideExponential({ url, siteaccess })` |
| browser, signed-in visitor | the visitor's OAuth token | `bearerToken(() => token, refresh)` of the client, in a factory |
| browser needing more than the anonymous rate limit | a public read key | `apiKey()` with a key made `--public` |
| server render | anonymous, or a key from `process.env` provided only in `app.config.server.ts` | a factory with an optional token |
| prerender (build) | a key from the build environment | as the server render |

## Server-only providers

Angular SSR merges `app.config.server.ts` into the application's configuration on the server only. Provide secrets
there, from `process.env`:

```ts
import { InjectionToken, type ApplicationConfig } from '@angular/core';

declare const SERVER_KEY: InjectionToken<string | null>; // exported by your exponential.ts, below

declare const SERVER_KEY_VALUE: string | undefined; // process.env['EXPONENTIAL_API_KEY'] in your server config
export const serverConfig: ApplicationConfig = {
  providers: [{ provide: SERVER_KEY, useValue: SERVER_KEY_VALUE ?? null }],
};
```

```ts
// exponential.ts (shared by both configs)
import { InjectionToken } from '@angular/core';
export const SERVER_KEY = new InjectionToken<string | null>('SERVER_KEY');
```

**Careful:** a page rendered with a key shows what the key's owner may read, and `TransferState` carries those
answers into the HTML. Give the key's owner only the read policies visitors have, or render such pages privately.

## Visitors who sign in

A visitor's OAuth token belongs to that visitor's requests only:

- in the browser, provide a client with `bearerToken()` reading the token from your session service;
- on the server, a client per request (a factory reading a per-request token), and a private response;
- refresh after a 401 is the client's: `bearerToken(token, refresh)`.

## Mutations

The query function is for queries. Send mutations with `injectExponential()`; they need a key with `graphql:write`
(servers) or a visitor token whose user may change the content. See `@exponentialcms/write` for typed mutations.

More about keys, scopes and the server's checks: [exponential-background.md](exponential-background.md#signing-in-anonymous-keys-tokens).
