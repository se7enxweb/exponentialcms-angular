# Caching

**What this is.** The three caches around an Angular application on Exponential (TransferState, the CDN in front of
server-rendered pages, the server's response cache) and what this package does for each. **When to use it.** Putting
pages behind a CDN, or deciding what not to cache.

Quick example, Fastly with a lower tag limit:

```ts
import { provideExponential } from '@exponentialcms/angular';

const providers = provideExponential({ url: 'https://www.example.com' }, { cacheTagHeader: 'Surrogate-Key', maxCacheTags: 300 });
```

## The caches

| Cache | Lives | Purged by |
|---|---|---|
| `TransferState` | one page view: server render to browser hydration | itself: entries are forgotten when the app is stable |
| the CDN | in front of your server, per page address | your webhook route, by tag ([revalidation.md](revalidation.md)) |
| Exponential's response cache | on the site, for persisted queries | the site, on every publish |

The query function does not cache across calls in the browser: after hydration every call asks the site. Add your
own cache (a service with a `Map`, or signals) for data many components share.

## Cache tags on pages

On the server, every answer's tags are merged into one header of `RESPONSE_INIT`:

- the header is `cacheTagHeader` (`Cache-Tag`); tags are joined with `,`, or with a space for `Surrogate-Key`;
- each tag gets `cacheTagPrefix` in front (none by default), and a tag that is not a plain name (letters, digits,
  `_ . -`) is left out;
- tags already in that header (set by your own code) are kept, and duplicates are dropped;
- above `maxCacheTags` distinct tags, or when the header would pass 16 000 characters (what Cloudflare and Fastly
  read), the header becomes `ez-all` (with the prefix) and stays so for the rest of that response. Tags are never
  cut: a header the CDN reads only in part would make purges miss the page, and `ez-all` is purged by every change;
- other headers of `RESPONSE_INIT` are not touched; a plain object of headers is replaced by a `Headers` object.

It never makes a page more public than it is. Each time an answer's tags are added, the response is checked:

| The response | What happens |
|---|---|
| `Cache-Control` says `private` or `no-store` | no tag header, and no CDN cache header (`CDN-Cache-Control`, `Surrogate-Control` ...) |
| sets a cookie (`Set-Cookie`) | made private: `Cache-Control: private, no-store`, no tag or CDN cache header, `Vary: Cookie` |
| status not 2xx (a 404, a redirect, an error page) | not tagged |
| anything else | tagged |

Set `Cache-Control` (and cookies, and the status) **before** the queries of the page run, so the check sees them. A
page made private after a query loses the tags at the next query; to be sure, make it private in `server.ts` too.

## Private pages

A page rendered with a visitor's token or a preview token must never be stored by a shared cache. Mark it private
before the page renders (for example in a route guard or a resolver that writes `RESPONSE_INIT`):

```ts
import { inject } from '@angular/core';
import { RESPONSE_INIT } from '@angular/core';

export function markPrivate(): void {
  const init = inject(RESPONSE_INIT, { optional: true });
  if (!init) return; // in the browser
  const headers = init.headers instanceof Headers ? init.headers : new Headers(init.headers);
  headers.set('Cache-Control', 'private, no-store');
  init.headers = headers;
}
```

The integration then writes no tags for that page. In `server.ts`, the client's `makePrivate(headers)` does the same
for any response and also adds `Vary: Cookie`.

## Persisted queries

`injectExponentialQuery()` sends query text. For public pages, persisted queries are much cheaper on the site (see
the client's persisted-query guide); call them with `injectExponential().persisted(...)`, and track them with a
pending task (see [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md#zoneless)). They are not written to
`TransferState` or the page's tags by this package; do that yourself if you need it.
