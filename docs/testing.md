# Testing with the mock

**What this is.** How to test components and services that use `@exponentialcms/angular` without a site: a mock
`fetch` for the client, `TestBed` or a bare injector, and simulating the server and the browser. **When to use it.**
Unit tests and CI.

Quick example with a bare injector (no `TestBed`), as the examples do:

```ts
import { Injector, PLATFORM_ID, createEnvironmentInjector, runInInjectionContext, type EnvironmentInjector } from '@angular/core';
import { createClient, type FetchLike } from '@exponentialcms/client';
import { injectExponentialQuery, provideExponential } from '@exponentialcms/angular';

const fetch: FetchLike = async () => new Response(JSON.stringify({ data: { node: { name: 'About' } } }), { headers: { 'Content-Type': 'application/json' } });
const env = createEnvironmentInjector(
  [provideExponential(createClient({ url: 'https://test.invalid', fetch })), { provide: PLATFORM_ID, useValue: 'browser' }],
  Injector.NULL as unknown as EnvironmentInjector,
);
const data = await runInInjectionContext(env, () => injectExponentialQuery())('{ node(id: 2) { name } }');
```

## The mock site

[`examples/_mock/site.ts`](../examples/_mock/site.ts) answers like `/api/graphql` by operation name, sends real
headers (cache tags, request id), and records requests. Copy it into your tests and pass `fetch: site.fetch` to the
client options of `provideExponential()`. [`examples/_mock/angular.ts`](../examples/_mock/angular.ts) has helpers for
injectors, observable pending tasks, an `ApplicationRef` you make stable yourself, and the hand-over of
`TransferState` from server to browser.

## With TestBed

```ts
import { TestBed } from '@angular/core/testing';
import { createClient, type FetchLike } from '@exponentialcms/client';
import { provideExponential } from '@exponentialcms/angular';

declare const fetch: FetchLike; // the mock site's fetch
TestBed.configureTestingModule({
  providers: [provideExponential(createClient({ url: 'https://test.invalid', fetch }))],
});
```

Components that call the query function in their constructor start the request when created; await the promise or
use `fixture.whenStable()` (the query is a pending task where Angular provides `PendingTasks`).

## Simulating the server

Provide `PLATFORM_ID: 'server'`, a `TransferState`, and a `RESPONSE_INIT` object, then assert on them:

| To test | Provide | Assert |
|---|---|---|
| answers handed to the browser | `TransferState` | `state.get(makeStateKey(queryKey(doc, vars)), null)` |
| cache tags of the page | `RESPONSE_INIT: {}` | `(init.headers as Headers).get('Cache-Tag')` |
| the render waits | `PendingTasks` with a counting `add()` | the count while the request runs |
| tag overflow | `maxCacheTags` small | header is `ez-all` |

## Simulating hydration

Copy the server's `TransferState` into a new one (`JSON.parse(state.toJson())`, then `set` each key), provide it with
`PLATFORM_ID: 'browser'`, and assert that no request is sent. Provide an `ApplicationRef` stand-in whose
`whenStable()` you resolve to test forgetting.

## Contract tests

A mock does not validate queries. Run your page queries once against a test site (never production), for example in
a nightly job, to catch schema changes. This repository's `live.yml` does a smoke test against a live site.
