# Providing the client (deep dive)

**What this is.** How `provideExponential()` puts the client into Angular's dependency injection, the three ways to
give it a client, injection contexts, several clients in one application, and the injection tokens. **When to use
it.** Anything beyond one client in `app.config.ts`.

Quick example:

```ts
import { type ApplicationConfig } from '@angular/core';
import { provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = {
  providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
};
```

## Three ways to give it a client

```ts
import { InjectionToken, inject } from '@angular/core';
import { apiKey, createClient } from '@exponentialcms/client';
import { provideExponential } from '@exponentialcms/angular';

// 1. options: created on first injection
provideExponential({ url: 'https://www.example.com', siteaccess: 'site' });

// 2. a client you made (shared with code outside Angular, for example server.ts)
const shared = createClient({ url: 'https://www.example.com' });
provideExponential(shared);

// 3. a factory, which may inject configuration
export const CMS_URL = new InjectionToken<string>('CMS_URL');
provideExponential(() => createClient({ url: inject(CMS_URL), auth: apiKey('expk_server_only') }));
```

How the argument is read: a function is a factory; an object with `execute` and `request` functions is a client;
anything else is `ClientOptions`. A factory that returns a different client each time is called once per injector
anyway (Angular caches the value).

## Injection contexts

`injectExponential()`, `injectExponentialQuery()` and `injectTransferredAnswer()` call Angular's `inject()`, so they
work only in an injection context:

| Works | Does not work |
|---|---|
| a field initializer of a component, directive, pipe or service | a method called later (`ngOnInit`, an event handler) |
| a constructor | a `setTimeout` or `then` callback |
| a provider's `useFactory` | module top level |
| `runInInjectionContext(injector, () => ...)` | |

Outside one, Angular throws `NG0203`. Make the query function in a field and call it anywhere later:

```ts
import { Component } from '@angular/core';
import { injectExponentialQuery } from '@exponentialcms/angular';

@Component({ selector: 'app-search', template: `<button (click)="search('yoga')">Search</button>` })
export class SearchComponent {
  private readonly query = injectExponentialQuery(); // injection context: here
  search(text: string): void {
    void this.query('query Search($text: String) { search(text: $text) { totalCount } }', { text }); // any time later
  }
}
```

## Several clients

The nearest provider wins. Give a lazy route or a child injector its own `provideExponential()` for another
siteaccess, another site, or other credentials (example 08):

```ts
import { createEnvironmentInjector, type EnvironmentInjector } from '@angular/core';
import { provideExponential } from '@exponentialcms/angular';

declare const parent: EnvironmentInjector;
const german = createEnvironmentInjector([provideExponential({ url: 'https://www.example.com', siteaccess: 'ger' })], parent);
```

`TransferState` is one per application: answers of both clients share it, keyed by query text and variables. Two
clients that run the **same query with the same variables** in one page would share one key; make the queries differ
(an `operationName`, a comment) if that can happen.

## The tokens

`EXPONENTIAL_CLIENT` holds the client and `EXPONENTIAL_OPTIONS` the resolved options. `EXPONENTIAL_OPTIONS` is also
`providedIn: 'root'` with the defaults, so it resolves in an application's root injector even without
`provideExponential()`; an environment injector you create yourself with a null parent is not a root injector, so
there it needs the provider (as in tests).

## Per-visitor credentials on the server

A server render that signs in as the visitor (an OAuth token from a cookie) needs a client per request. Provide it
from a factory that reads a per-request token you provide in `server.ts` (for example through `REQUEST` of
`@angular/core`), never from a module variable:

```ts
import { InjectionToken, inject } from '@angular/core';
import { bearerToken, createClient } from '@exponentialcms/client';
import { provideExponential } from '@exponentialcms/angular';

export const VISITOR_TOKEN = new InjectionToken<string | null>('VISITOR_TOKEN');
provideExponential(() => {
  const token = inject(VISITOR_TOKEN, { optional: true });
  return createClient({ url: 'https://www.example.com', ...(token ? { auth: bearerToken(token) } : {}) });
});
```

Such pages are private: see [caching.md](caching.md#private-pages).
