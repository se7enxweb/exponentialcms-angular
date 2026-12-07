# @exponentialcms/angular

[![CI](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md) ![npm: not published yet](https://img.shields.io/badge/npm-not%20published%20yet-lightgrey)

> Status: 1.0.0, pre-release, not published to npm yet. Install from GitHub until then:
> `npm install github:se7enxweb/exponentialcms-angular`.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

Angular integration for the [Exponential CMS](https://github.com/se7enxweb/exponential): the client as a provider,
queries that run once on the server and hydrate in the browser (TransferState), and the purge tags of a
server-rendered page. TypeScript, ESM and CommonJS (the CommonJS build loads `@angular/core`, which is ESM only, so it
needs Node 20.19+ or 22.12+), no runtime dependencies (`@angular/core` 19 or later
and `@exponentialcms/client` are peers). No components or decorators: it works with standalone components, signals
and zoneless applications, and needs no Angular compiler step of its own.

```sh
npm install @exponentialcms/client @exponentialcms/angular
```

## Setup

```ts
// app.config.ts
import { type ApplicationConfig } from '@angular/core';
import { provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = {
  providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
};
```

`provideExponential()` takes a client, the options of `createClient()`, or a factory (which may `inject()`). Options:
`cacheTagHeader` (`Cache-Tag`; `Surrogate-Key` joins with spaces), `maxCacheTags` (500; above it, or past 16 000
characters, only `ez-all`), `cacheTagPrefix` (none), `transferState` (true). A page that is private, sets a cookie or
is not 2xx is never tagged.

## Queries

```ts
import { Component, signal } from '@angular/core';
import { injectExponentialQuery, injectTransferredAnswer } from '@exponentialcms/angular';

const ARTICLE = 'query ($id: Int) { node(id: $id) { name } }';
type Article = { node: { name: string } | null };

@Component({ selector: 'app-article', template: `<h1>{{ article()?.node?.name }}</h1>` })
export class ArticleComponent {
  private readonly query = injectExponentialQuery();
  // the server's answer at once in the browser, so hydration keeps the server's DOM
  readonly article = signal(injectTransferredAnswer<Article>(ARTICLE, { id: 312 }));

  constructor() {
    if (!this.article()) void this.query<Article>(ARTICLE, { id: 312 }).then((data) => this.article.set(data));
  }
}
```

With Angular SSR, each answer on the server is kept in `TransferState`, so the browser hydrates without asking
again; there the answers left by the server are read until the application is stable, then forgotten, and later
calls ask the site. A query on the server is a pending task, so a zoneless server render waits for it. The cache
tags of every answer go to the page's response (`RESPONSE_INIT`, header `Cache-Tag`), for a CDN that purges by tag.
`RESPONSE_INIT` exists for routes rendered on demand (`RenderMode.Server` with `AngularAppEngine`); prerendered
routes and the older `CommonEngine` have none, so they carry no tags. `injectExponential()` returns the client
itself, for mutations, persisted queries, uploads or subscriptions.

## Revalidation

Check the webhooks in your SSR server (`server.ts`) with the client's receiver, and purge your CDN by tag:

```ts
import { createWebhookReceiver, webhookResponse } from '@exponentialcms/client';

declare const cdn: { purgeTags(tags: string[]): Promise<void> };
const receive = createWebhookReceiver({ secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me', invalidate: (tags) => cdn.purgeTags(tags) });
export const revalidate = async (incoming: Request): Promise<Response> => webhookResponse(await receive(incoming));
```

Rich text renders with `@exponentialcms/richtext` (`toHtml()`) bound to `[innerHTML]`; Angular's sanitizer keeps
its output.

## Features

- **The client as a provider**: options, a client, or a factory that may `inject()`; several clients by injector.
- **Queries that run once**: on the server the answer goes into `TransferState`; the browser reads it instead of
  asking again, and synchronously with `injectTransferredAnswer()` for flicker-free hydration.
- **Zoneless-ready**: every server request is a pending task.
- **Cache tags on pages** rendered on demand, merged over every query of the page, with a tag limit.
- **Stable keys** of queries and variables (`queryKey()`), whatever the key order.
- **No compiler step**: plain TypeScript providers; standalone components, signals, NgModules all work.

## Compatibility

| | Supported | Tested in CI |
|---|---|---|
| `@angular/core` | 19 and later | 22.3 |
| Angular SSR (`AngularAppEngine`, prerendering, `CommonEngine`) | 19 and later | no (real `@angular/core` with stand-ins for the render) |
| Node.js | 20.19+, 22.12+, 24 | 20, 22, 24 |
| TypeScript | 5.x | 5.9 |
| `@exponentialcms/client` | 1.x | a pinned commit |

## Documentation

Start at **[docs/README.md](docs/README.md)**, with reading paths for beginners, Angular developers, operations and
maintainers. Highlights: [getting started](docs/getting-started.md), [configuration](docs/configuration.md),
[API reference](docs/api-reference.md), [TransferState and hydration](docs/transfer-state.md),
[rendering modes](docs/rendering-ssr-ssg-edge.md), [caching](docs/caching.md), [revalidation](docs/revalidation.md),
[testing](docs/testing.md), [troubleshooting](docs/troubleshooting.md), and [8 runnable examples](examples/README.md).

## Development

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples
```

See [docs/maintainers.md](docs/maintainers.md).

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
