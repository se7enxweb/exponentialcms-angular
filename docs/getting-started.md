# Getting started

**What this is.** A guided first hour with `@exponentialcms/angular`: provide the client, query from a component,
render on the server, hydrate without asking twice, and tag pages for a CDN. **When to use it.** You have an Angular
19+ application (standalone components; zoneless or not) and an Exponential site, or just want to try the mock.

Quick example, the whole idea:

```ts
import { Component, signal, type ApplicationConfig } from '@angular/core';
import { injectExponentialQuery, injectTransferredAnswer, provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = {
  providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
};

const HOME = 'query Home { node(urlAlias: "/") { name } }';
type Home = { node: { name: string } | null };

@Component({ selector: 'app-home', template: `<h1>{{ home()?.node?.name }}</h1>` })
export class HomeComponent {
  private readonly query = injectExponentialQuery();
  readonly home = signal(injectTransferredAnswer<Home>(HOME));
  constructor() {
    if (!this.home()) void this.query<Home>(HOME).then((data) => this.home.set(data));
  }
}
```

## Before you start

| You need | Why |
|---|---|
| Angular 19 or later (`@angular/core`) | `RESPONSE_INIT`, `PendingTasks` and `TransferState` as this package uses them |
| Node.js 20.19+ or 22.12+ | the CommonJS build loads `@angular/core`, which is ESM only |
| `@exponentialcms/client` | the client this package provides (a peer dependency) |
| an Exponential 6 site with the GraphQL API on | see [exponential-background.md](exponential-background.md#switching-the-api-on) |
| for a browser on another host: CORS on the site | [exponential-background.md](exponential-background.md#cors-for-browsers-on-another-host) |

## Step 1: install

```bash
npm install @exponentialcms/client @exponentialcms/angular
```

More: [installation.md](installation.md).

## Step 2: provide the client

```ts
import { type ApplicationConfig } from '@angular/core';
import { provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = {
  providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
};
```

`provideExponential()` takes the options of `createClient()`, a client, or a factory. Everything else in this package
reads the client from Angular's dependency injection. Details: [providers.md](providers.md).

## Step 3: a first query

```ts
import { Component, signal } from '@angular/core';
import { injectExponentialQuery } from '@exponentialcms/angular';

type Data = { siteaccess: { name: string; languages: string[] } };

@Component({ selector: 'app-where', template: `<p>{{ data()?.siteaccess?.name }}</p>` })
export class WhereComponent {
  private readonly query = injectExponentialQuery();
  readonly data = signal<Data | undefined>(undefined);
  constructor() {
    void this.query<Data>('{ siteaccess { name languages } }').then((d) => this.data.set(d));
  }
}
```

`injectExponentialQuery()` must be called in an injection context (a field initializer or the constructor). The
function it returns can be called later, anywhere.

## Step 4: typed queries

```ts
import { gql } from '@exponentialcms/client';

export const ARTICLE = gql<{ node: { name: string; published: string | null } | null }, { alias: string }>`
  query Article($alias: String) { node(urlAlias: $alias) { name published } }
`;
```

The query function infers the data type from a `TypedDocument`. For a whole site, generate types with
`@exponentialcms/codegen`.

## Step 5: server-side rendering

With Angular SSR (`@angular/ssr`), nothing changes in the component. On the server the same call:

1. runs the query, holding a pending task so the render waits for it;
2. stores the answer in `TransferState`, which Angular writes into the page;
3. adds the answer's cache tags to the `Cache-Tag` header of the page (routes rendered on demand).

## Step 6: hydrate without asking twice

Start the signal with `injectTransferredAnswer()`, as in the quick example. In the browser it returns the server's
answer synchronously, so the first render already has the data and hydration keeps the server's DOM. Details:
[transfer-state.md](transfer-state.md).

## Step 7: purge pages when content changes

Point an Exponential webhook at a route of your `server.ts` and purge your CDN by the event's tags:
[revalidation.md](revalidation.md).

## Where next

| You want to | Read |
|---|---|
| understand SSR, prerendering and hydration | [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) |
| set every option | [configuration.md](configuration.md) |
| sign in or write content | [authentication.md](authentication.md) |
| test components | [testing.md](testing.md) |
| copy working code | [examples/](../examples/README.md) |
