# 05: The options

**Shows:** the options of `provideExponential()`, `ExponentialAngularOptions`: `cacheTagHeader`, `maxCacheTags`,
`cacheTagPrefix` and `transferState`, and the pages that are never tagged.

```bash
npm run build && npm run examples -- 05
```

| Option | Default | Effect |
|---|---|---|
| `cacheTagHeader` | `Cache-Tag` | the header of `RESPONSE_INIT` the tags go to; `Surrogate-Key` (any case) is joined with spaces, every other name with commas |
| `maxCacheTags` | `500` | more distinct tags than this on one page (or a header over 16 000 characters): the header becomes `ez-all` for the rest of that response; a positive integer, anything else throws a `TypeError` |
| `cacheTagPrefix` | none | put in front of every tag; letters, digits, `_ . -` only |
| `transferState` | `true` | `false`: nothing is kept on the server, nothing is read in the browser |

`ez-all` is purged by every content change, so an overflowing page is still purged correctly, only more often.

A page whose `Cache-Control` is `private` or `no-store` gets no tags; one that sets a cookie is made private
(`private, no-store`, `Vary: Cookie`); one whose status is not 2xx is not tagged. Set these before the page's
queries run.
