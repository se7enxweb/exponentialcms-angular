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
- tags already in that header (set by your own code) are kept, and duplicates are dropped;
- above `maxCacheTags` distinct tags the header becomes `ez-all`, and stays `ez-all` for the rest of that response;
- other headers of `RESPONSE_INIT` are not touched; a plain object of headers is replaced by a `Headers` object.

Limits of this behavior, compared with the client's `applyCacheTags()`:

| | `@exponentialcms/angular` | client `applyCacheTags()` |
|---|---|---|
| tag separator | `,`, or a space for `Surrogate-Key` | per CDN |
| limit | number of tags (`maxCacheTags`), then `ez-all` | 16 000 characters, then `no-store` |
| tag characters checked | no (tags come from the server's header, which only sends plain names) | yes |
| prefix | no | yes |
| private answers | **tagged anyway** | never tagged |

## Private pages

This package does not look at `Cache-Control` or cookies: a page rendered with a visitor's token or a preview token
is tagged like any other. Such a page must never be stored by a shared cache. In `server.ts`, after rendering, make
the response private:

```ts
declare const response: Response;
declare const isPersonal: boolean;
if (isPersonal) {
  response.headers.set('Cache-Control', 'private, no-store');
  response.headers.delete('Cache-Tag'); // or your cacheTagHeader
  response.headers.append('Vary', 'Cookie');
}
```

A current `@exponentialcms/client` has `makePrivate(headers)`, which does this and also removes every CDN-specific
cache header (`CDN-Cache-Control`, `Surrogate-Control` ...).

## Persisted queries

`injectExponentialQuery()` sends query text. For public pages, persisted queries are much cheaper on the site (see
the client's persisted-query guide); call them with `injectExponential().persisted(...)`, and track them with a
pending task (see [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md#zoneless)). They are not written to
`TransferState` or the page's tags by this package; do that yourself if you need it.
