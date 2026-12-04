# SSR, prerendering, hydration and the edge

**What this is.** What `@exponentialcms/angular` does in each Angular rendering mode: client-side rendering, server
rendering on demand, prerendering (SSG), and edge deployments. **When to use it.** Choosing render modes for routes
that show Exponential content.

Quick example, render modes per route with `@angular/ssr`:

```ts
// app.routes.server.ts (types reduced to what this block uses; they come from @angular/ssr)
type ServerRoute = { path: string; renderMode: number };
declare const RenderMode: { Server: number; Prerender: number; Client: number };

export const serverRoutes: ServerRoute[] = [
  { path: 'news/**', renderMode: RenderMode.Server },   // on demand: TransferState + cache tags
  { path: 'about', renderMode: RenderMode.Prerender },  // at build time: TransferState, no tags
  { path: 'account/**', renderMode: RenderMode.Client }, // browser only
];
```

## What happens in each mode

| Mode | Queries run | TransferState | Cache tags on the page | Pending tasks |
|---|---|---|---|---|
| client (`RenderMode.Client`, or no SSR) | in the browser | not used | none | not needed |
| on demand (`RenderMode.Server`, `AngularAppEngine`) | on the server per request, then reused in the browser | written and read | yes, in `cacheTagHeader` | the render waits |
| prerender (`RenderMode.Prerender`) | at build time | written and read | no (`RESPONSE_INIT` is not provided) | the build waits |
| `CommonEngine` (older SSR) | on the server | written and read | no (`RESPONSE_INIT` is not provided) | the render waits |

## On demand

The best fit for content that changes: each response is tagged and a CDN can cache it until a webhook purges it. Set
`Cache-Control` for the CDN in your server (for example `public, s-maxage=600`) and keep private pages out of the CDN
([caching.md](caching.md#private-pages)).

## Prerendering

- The build needs to reach the site (and a key if it reads restricted content: provide it with a factory reading a
  build-time variable, never into the browser bundle).
- Pages are rebuilt only when you rebuild: trigger a build from a webhook route that verifies the signature.
- To list routes to prerender, query `children` with cursors in `getPrerenderParams`.

## Zoneless

The client's `fetch` is not tracked by Angular. The query function adds a `PendingTasks` task for every request, so
a zoneless server render (and `whenStable()`) waits for it. Calls you make with `injectExponential()` directly are not
tracked: wrap them yourself.

```ts
import { PendingTasks, inject } from '@angular/core';
import { injectExponential } from '@exponentialcms/angular';

export function injectTrackedPersisted() {
  const client = injectExponential();
  const tasks = inject(PendingTasks);
  return async (id: string, variables?: Record<string, unknown>) => {
    const done = tasks.add();
    try {
      return await client.persisted(id, variables);
    } finally {
      done();
    }
  };
}
```

## Edge

`AngularAppEngine` can run on edge platforms that offer Node compatibility. The client needs only `fetch` and Web
APIs. On the edge, read secrets from the platform's environment in the server entry and pass them through a factory.
This setup is not tested in CI.

## Browser-only applications

Without SSR the package still works: `injectExponentialQuery()` asks the site on every call, and
`injectTransferredAnswer()` always returns `undefined`. The site must allow your origin (CORS).
