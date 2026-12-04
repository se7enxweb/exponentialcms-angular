# @exponentialcms/angular

[![CI](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/ci.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/ci.yml) [![Live integration](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/live.yml/badge.svg)](https://github.com/se7enxweb/exponentialcms-angular/actions/workflows/live.yml)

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
import { provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = {
  providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
};
```

`provideExponential()` takes a client, the options of `createClient()`, or a factory (which may `inject()`). Options:
`cacheTagHeader` (`Cache-Tag`; `Surrogate-Key` joins with spaces), `maxCacheTags` (500; above it only `ez-all`),
`transferState` (true).

## Queries

```ts
const ARTICLE = 'query ($id: Int) { node(id: $id) { name } }';

@Component({ selector: 'app-article', template: `<h1>{{ article()?.node?.name }}</h1>` })
export class ArticleComponent {
  private readonly query = injectExponentialQuery();
  // the server's answer at once in the browser, so hydration keeps the server's DOM
  readonly article = signal(injectTransferredAnswer<{ node: { name: string } }>(ARTICLE, { id: 312 }));

  constructor() {
    if (!this.article()) this.query<{ node: { name: string } }>(ARTICLE, { id: 312 }).then((data) => this.article.set(data));
  }
}
```

With Angular SSR, each answer on the server is kept in `TransferState`, so the browser hydrates without asking
again; there the answers left by the server are read until the application is stable (every component of the first
render finds them), then forgotten, and later calls ask the site. A query on the server is a pending task, so a
zoneless server render waits for it before the page is serialized. The purge tags of
every answer go to the page's response (`RESPONSE_INIT`, header `Cache-Tag`), for a CDN that purges by tag.
`RESPONSE_INIT` exists for routes rendered on demand (`RenderMode.Server` with `AngularAppEngine`); prerendered
routes and the older `CommonEngine` have none, so they carry no tags. The key
of an answer is the query and its variables (in any key order). `injectExponential()` returns the client itself, for
mutations, uploads or subscriptions.

## Revalidation

Angular SSR serves its pages from your own server (`server.ts`). Check and pass on the webhooks there with the
client's receiver:

```ts
import { createWebhookReceiver, webhookResponse } from '@exponentialcms/client';
const receive = createWebhookReceiver({ secret: process.env.EXPONENTIAL_WEBHOOK_SECRET!, invalidate: (tags) => cdn.purgeTags(tags) });
// app.post('/api/revalidate', async (req, res) => { ... webhookResponse(await receive(toWebRequest(req))) ... })
```

Rich text renders with `@exponentialcms/richtext` (`toHtml()`) bound to `[innerHTML]`; Angular's sanitizer keeps
its output.

## License

GNU General Public License v2.0 or (at your option) any later version. Copyright (C) Exponential Foundation and 7x.
