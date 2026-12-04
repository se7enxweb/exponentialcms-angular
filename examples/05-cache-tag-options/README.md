# 05: The options

**Shows:** the three options of `provideExponential()`, `ExponentialAngularOptions`: `cacheTagHeader`, `maxCacheTags`
and `transferState`.

```bash
npm run build && npm run examples -- 05
```

| Option | Default | Effect |
|---|---|---|
| `cacheTagHeader` | `Cache-Tag` | the header of `RESPONSE_INIT` the tags go to; `Surrogate-Key` (any case) is joined with spaces, every other name with commas |
| `maxCacheTags` | `500` | more distinct tags than this on one page: the header becomes `ez-all` for the rest of that response |
| `transferState` | `true` | `false`: nothing is kept on the server, nothing is read in the browser |

`ez-all` is purged by every content change, so an overflowing page is still purged correctly, only more often.
