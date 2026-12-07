# @exponentialcms/angular

[![CI](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/live.yml) [![License: MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20OR%20LGPL--2.1--or--later%20OR%20GPL--2.0--or--later-blue)](LICENSING.md)

Angular integration for the [Exponential CMS](https://github.com/se7enxweb/exponential), for Angular developers who
render Exponential content in an Angular application, with or without SSR: the client as a provider, queries that run
once on the server and hydrate in the browser (TransferState), the purge tags of a server-rendered page, and two
standalone components, `ExpRichTextComponent` for rich text fields and `ExpImageComponent` for image aliases.
TypeScript, ESM and CommonJS (the CommonJS build loads `@angular/core`, which is ESM only, so it needs Node 20.19+ or
22.12+), no runtime dependencies of its own. The components ship compiled for the Angular linker (partial
compilation), so AOT applications use them as they are; they work with signals and zoneless applications.

> New here? The [5-minute Hello World](https://github.com/se7enxweb/create-exponentialcms/blob/main/docs/getting-started.md) runs Exponential 6 in a container and puts a typed query on a page.

## Install

> Not on npm yet: the first release is being prepared. Until then install from GitHub:
> `npm install github:se7enxweb/exponentialcms-angular`.

```sh
npm i @exponentialcms/angular @exponentialcms/client @exponentialcms/richtext
```

Peer dependencies: `@angular/core` and `@angular/common` 19 or later, `@exponentialcms/client` ^1.0.0,
`@exponentialcms/richtext` ^1.0.0 (used by `ExpRichTextComponent`).

## Quick start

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

### Queries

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

### Revalidation

Check the webhooks in your SSR server (`server.ts`) with the client's receiver, and purge your CDN by tag:

```ts
import { createWebhookReceiver, webhookResponse } from '@exponentialcms/client';

declare const cdn: { purgeTags(tags: string[]): Promise<void> };
const receive = createWebhookReceiver({ secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me', invalidate: (tags) => cdn.purgeTags(tags) });
export const revalidate = async (incoming: Request): Promise<Response> => webhookResponse(await receive(incoming));
```

### Rich text and images

`ExpRichTextComponent` renders a rich text field from the template, element by element: no HTML string is inserted
(no `[innerHTML]`, no `bypassSecurityTrustHtml`), text is escaped by Angular, link addresses keep a safe scheme only,
and `target="_blank"` links get `rel="noopener noreferrer"`. `ExpImageComponent` renders an `<img>` of an image alias
with width, height, `srcset`/`sizes`, `loading="lazy"` and `decoding="async"`, and nothing for an alias that was not
asked for or an unsafe address. They are the Angular counterparts of `RichText` and `ExpImage` of
`@exponentialcms/react` and `@exponentialcms/vue`. They come from their own entry point,
`@exponentialcms/angular/components`, so the providers of the main entry still load in a plain Node script without
`@angular/common` or a compiler.

```ts
import { Component, input } from '@angular/core';
import type { ImageValueLike } from '@exponentialcms/client';
import type { RichTextLink } from '@exponentialcms/richtext';
import { ExpImageComponent, ExpRichTextComponent } from '@exponentialcms/angular/components';

// node(id: $id) { image { alt variations(aliases: ["i480", "i1200"]) { alias url width height } } body { xml links { nodeId href } } }
@Component({
  selector: 'app-article-body',
  imports: [ExpRichTextComponent, ExpImageComponent],
  template: `
    <exp-image [image]="image()" alias="i1200" [srcSetAliases]="['i480', 'i1200']" sizes="100vw" />
    <ng-template #embed let-e><app-embedded-object [id]="e.objectId" /></ng-template>
    <exp-rich-text [xml]="xml()" [links]="links()" [headingOffset]="1" [embed]="embed" />
  `,
})
export class ArticleBodyComponent {
  readonly image = input<ImageValueLike | null>(null);
  readonly xml = input<string | null>(null);
  readonly links = input<RichTextLink[] | null>(null);
}
```

Templates for links of your router (`link`), embedded objects (`embed`) and custom tags (`custom`) are described in
[docs/rich-text-and-images.md](docs/rich-text-and-images.md).

### Features

- **The client as a provider**: options, a client, or a factory that may `inject()`; several clients by injector.
- **Queries that run once**: on the server the answer goes into `TransferState`; the browser reads it instead of
  asking again, and synchronously with `injectTransferredAnswer()` for flicker-free hydration.
- **Zoneless-ready**: every server request is a pending task.
- **Cache tags on pages** rendered on demand, merged over every query of the page, with a tag limit.
- **Stable keys** of queries and variables (`queryKey()`), whatever the key order.
- **Rich text and images as components**: `ExpRichTextComponent` and `ExpImageComponent`, standalone, shipped
  compiled for the Angular linker (AOT and JIT).
- **Plain providers**: standalone components, signals, NgModules all work.

## API reference

The full reference, generated from the TSDoc of the source, is [docs/api-reference.md](docs/api-reference.md). Main
exports:

| Export | What it is |
|---|---|
| `provideExponential()` | the client (or its options, or a factory) as an environment provider |
| `injectExponential()` | the client of the injector |
| `injectExponentialQuery()` | a query function: TransferState, a pending task on the server, cache tags of the page |
| `injectTransferredAnswer()` | the server's answer, synchronously, for hydration |
| `queryKey()` | a stable key of a query and its variables |
| `EXPONENTIAL_CLIENT`, `EXPONENTIAL_OPTIONS` | the injection tokens |
| `ExpRichTextComponent` (from `@exponentialcms/angular/components`) | `<exp-rich-text>`: a rich text field as elements |
| `ExpImageComponent` (from `@exponentialcms/angular/components`) | `<exp-image>`: an `<img>` of an image alias |

## Configuration

`provideExponential(clientOrOptionsOrFactory, options?)` takes the integration options:

| Option | Type | Default | What it does |
|---|---|---|---|
| `cacheTagHeader` | `string` | `'Cache-Tag'` | the response header the purge tags of a server-rendered page go to (`Surrogate-Key` joins with spaces) |
| `maxCacheTags` | `number` (positive integer) | `500` | the most tags a page names; above it, or past 16 000 characters, only `ez-all` |
| `cacheTagPrefix` | `string` | `''` | put in front of every tag (several sites in one CDN zone); letters, digits, `_ . -` |
| `transferState` | `boolean` | `true` | keep answers in TransferState for the browser |

The component inputs:

| Component | Input | Type | Default |
|---|---|---|---|
| `exp-rich-text` | `xml` / `document` | `string \| null` / `RichTextDocument` | `null` (renders nothing) |
| | `links` | `RichTextLink[]` | none |
| | `resolveLink` | `(link) => string \| null \| undefined` | none |
| | `headingOffset` | `number` | `0` (kept within h1 to h6) |
| | `link`, `embed`, `custom` | `TemplateRef` | `<a>`, nothing, `<div/span data-custom>` |
| `exp-image` | `image`, `alias` (required) | `ImageValueLike`, `string` | `null` |
| | `srcSetAliases`, `sizes` | `string[]`, `string` | none |
| | `alt` | `string` | the image's own alt, else `''` |
| | `loading` | `'lazy' \| 'eager'` | `'lazy'` |
| | `imageClass` | `string` | none |

See [docs/configuration.md](docs/configuration.md).

## Errors

| Error | When |
|---|---|
| `TypeError: maxCacheTags is a positive integer` | `provideExponential()` with a `maxCacheTags` that is not a positive integer |
| `TypeError: a cache tag prefix holds letters, digits, _ . and - only` | a `cacheTagPrefix` with other characters |
| Angular `NG0203` | `inject*()` called outside an injection context |
| `NullInjectorError` | nothing provides the client (no `provideExponential()`) |
| `ExponentialError` and its subclasses | thrown by the client of `@exponentialcms/client` for a failed query; `injectExponentialQuery()` passes them on |

The components throw nothing: a rich text that does not parse renders nothing, an unsafe address renders no link or no
image. See [docs/errors-and-retries.md](docs/errors-and-retries.md).

## Runtime compatibility

| Runtime | Supported | Tested in CI |
|---|---|---|
| Node.js 20.19+, 22.12+, 24 | yes | yes (20, 22, 24, every push) |
| `@angular/core` / `@angular/common` 19 and later | yes | 22.3 only (unit tests render the components with `@angular/platform-server`) |
| Angular SSR (`AngularAppEngine`, prerendering, `CommonEngine`) | yes | not tested in CI (real `@angular/core` with stand-ins for the render) |
| Browsers (Angular applications) | yes | not tested in CI (standard Angular APIs only, no Node built-in) |
| TypeScript | 5.x and 6.x | 6.0 |
| Bun, Deno, workerd | not targeted (Angular SSR runs on Node.js) | not tested in CI |

## Security

- Never put a personal API key or token in `provideExponential()` of `app.config.ts`: it lands in the browser bundle.
  Give a key only to server-only providers (`app.config.server.ts`) from the environment; anonymous reading of public
  content needs no key.
- TransferState is part of the HTML of the page: query on the server only what every visitor may see, or keep such
  pages private. A page that is private, sets a cookie or is not 2xx is never tagged for the CDN.
- Rich text: use `ExpRichTextComponent`; it never inserts HTML. Never `bypassSecurityTrustHtml` on content from the
  site. Images: `ExpImageComponent` (or the client's `imageAttributes()`) keeps only safe addresses.
- Verify every webhook with the client's `createWebhookReceiver()` before purging.

More in [docs/security.md](docs/security.md).

## Related packages

- [`@exponentialcms/client`](https://github.com/se7enxweb/exponentialcms-client): the client this package provides
- [`@exponentialcms/richtext`](https://github.com/se7enxweb/exponentialcms-richtext): the rich text parser behind `ExpRichTextComponent`
- [`@exponentialcms/query`](https://github.com/se7enxweb/exponentialcms-query): a typed query builder
- [`@exponentialcms/codegen`](https://github.com/se7enxweb/exponentialcms-codegen): types for your content classes
- [`@exponentialcms/react`](https://github.com/se7enxweb/exponentialcms-react), [`@exponentialcms/vue`](https://github.com/se7enxweb/exponentialcms-vue): the same components for React and Vue

## Documentation

Start at **[docs/README.md](docs/README.md)**, with reading paths for beginners, Angular developers, operations and
maintainers. Highlights: [getting started](docs/getting-started.md), [configuration](docs/configuration.md),
[API reference](docs/api-reference.md), [rich text and images](docs/rich-text-and-images.md),
[TransferState and hydration](docs/transfer-state.md), [rendering modes](docs/rendering-ssr-ssg-edge.md),
[caching](docs/caching.md), [revalidation](docs/revalidation.md), [testing](docs/testing.md),
[troubleshooting](docs/troubleshooting.md), and [8 runnable examples](examples/README.md).

Exponential itself: [doc.exponential.earth](https://doc.exponential.earth/) and
[github.com/se7enxweb/exponential](https://github.com/se7enxweb/exponential).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/maintainers.md](docs/maintainers.md):

```bash
npm ci
npm run lint && npm run typecheck && npm test && npm run build && npm run docs:check && npm run examples
```

## License

Available under the MIT License, the GNU Lesser General Public License v2.1 or later, or the GNU General Public
License v2.0 or later, at your choice: `MIT OR LGPL-2.1-or-later OR GPL-2.0-or-later`.

Copyright (c) 2026 7x (se7enx.com); Copyright (C) Exponential Foundation and 7x. See [LICENSING.md](LICENSING.md)
and the license texts [LICENSE-MIT](LICENSE-MIT), [LICENSE-LGPL-2.1-or-later](LICENSE-LGPL-2.1-or-later) and
[LICENSE-GPL-2.0-or-later](LICENSE-GPL-2.0-or-later).
