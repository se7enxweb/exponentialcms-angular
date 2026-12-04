# Errors and retries

**What this is.** What fails in `@exponentialcms/angular`, what the query function throws, what the client retries,
and how a component or a server render should react. **When to use it.** Writing error handling for components and
pages.

Quick example:

```ts
import { ExponentialError, ExponentialGraphQLError } from '@exponentialcms/client';
import { runInInjectionContext } from '@angular/core';
import { injectExponentialQuery } from '@exponentialcms/angular';

const query = runInInjectionContext(injector, () => injectExponentialQuery());
try {
  await query('{ node(urlAlias: "about") { name } }');
} catch (error) {
  if (error instanceof ExponentialGraphQLError) console.error('refused:', error.codes);
  else if (error instanceof ExponentialError) console.error(error.kind, error.requestId);
  else throw error;
}
```

## What can fail

| Where | Error | Cause |
|---|---|---|
| `injectExponential()`, `injectExponentialQuery()`, `injectTransferredAnswer()` | Angular `NG0203` | called outside an injection context |
| the same | `NullInjectorError` (`No provider found for InjectionToken ExponentialClient`) | no `provideExponential()` in this injector or its parents |
| `provideExponential(options)` on first injection | `TypeError` from `createClient()` | `url` missing, or no `fetch` |
| the query function | any `ExponentialError` of the client | see below |
| the query function on the server | the same; nothing is stored, the pending task is released | |

`queryKey()` and the options never throw.

## Errors of the query function

The query function calls `client.execute()` and throws exactly what the client throws:

| Error | When | Retried by the client |
|---|---|---|
| `ExponentialGraphQLError` | the answer has `errors` (partial answers are not returned) | no |
| `ExponentialRateLimitError` | 429 | when `Retry-After` is short |
| `ExponentialShieldChallengeError` | the request shield's browser check | never |
| `ExponentialHttpError` | another status without a GraphQL body | 502, 503, 504 |
| `ExponentialNetworkError`, `ExponentialTimeoutError` | no answer | yes |
| `ExponentialInvalidResponseError` | a 2xx that is not a GraphQL answer | no |

Retries are configured on the client: `provideExponential({ url, retry: { attempts: 4 } })`. The query function has
no `allowPartial`; use `injectExponential().execute(doc, vars, { allowPartial: true })` for partial data (it is not
kept in `TransferState`).

A query for content the user may not read does not fail: the field is `null`. Check for `null` and render your 404.

## In a server render

An error thrown during the render fails the render, and Angular SSR answers with its error page (or falls back to
client rendering, depending on your server). Catch in the component and render a fallback when part of a page may
fail:

```ts
import { Component, signal } from '@angular/core';
import { injectExponentialQuery } from '@exponentialcms/angular';

@Component({ selector: 'app-latest', template: `@if (failed()) { <p>News are unavailable.</p> } @else { <p>{{ count() }} articles</p> }` })
export class LatestComponent {
  private readonly query = injectExponentialQuery();
  readonly count = signal(0);
  readonly failed = signal(false);
  constructor() {
    this.query<{ children: { totalCount: number } }>('{ children(parentId: 2) { totalCount } }')
      .then((d) => this.count.set(d.children.totalCount))
      .catch(() => this.failed.set(true));
  }
}
```

A failed query is not in `TransferState`, so the browser runs it again during hydration.

## The status of the page

For a missing node, set a 404 on the server through `RESPONSE_INIT` (on-demand rendering):

```ts
import { RESPONSE_INIT, inject } from '@angular/core';

export function markNotFound(): void {
  const init = inject(RESPONSE_INIT, { optional: true });
  if (init) init.status = 404;
}
```

Call it in an injection context, before the first `await` of the component that knows.
