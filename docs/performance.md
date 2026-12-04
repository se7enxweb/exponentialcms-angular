# Performance

**What this is.** What a page built with `@exponentialcms/angular` costs: requests per page view, the size of
`TransferState`, server render time, and how to reduce each. **When to use it.** Pages feel slow, HTML is large, or the
site's rate limits are near.

Quick example, one request for a whole page instead of three:

```ts
import { gql } from '@exponentialcms/client';

export const PAGE = gql<{ node: { name: string } | null; menu: { nodes: { name: string }[] }; footer: { name: string } | null }, { alias: string }>`
  query Page($alias: String) {
    node(urlAlias: $alias) { name }
    menu: children(parentId: 2) { nodes { name } }
    footer: node(urlAlias: "footer") { name }
  }
`;
```

## Requests per page view

| Rendering | Requests to the site |
|---|---|
| server render + hydration with `injectTransferredAnswer()` | one per query on the server, **none** in the browser |
| server render, query function only | one per query on the server, none in the browser (it reads TransferState), but a flicker |
| `transferState: false` | one per query on the server **and** one in the browser |
| browser only | one per query per page view |
| CDN hit | **none** |

## Checklist

1. Put on-demand pages behind a CDN with tags; purge by webhook. A CDN hit costs the site and your server nothing.
2. One query per page (aliases), not one per component: the site batches the loading of one query.
3. Ask only for what the page shows: every field adds to the site's work and to the HTML (TransferState).
4. Keep lists short (`limit`), and do not ask for `totalCount` unless you show it.
5. Persisted queries for hot public pages (`injectExponential().persisted()`), answered in about a millisecond.
6. Watch the anonymous rate limit: every server render queries from your server's IP address (120 per minute by
   default). Use the CDN, a key for the server, or ask the site for a higher limit.

## TransferState size

Every answer of the server render is inlined into the HTML. A query that returns 200 KB of JSON makes every page
200 KB larger and slows hydration. Measure with your browser's view of `<script id="ng-state">`.

## Cost of the package

`queryKey()` hashes the query text and the variables (a few microseconds). Writing tags merges into one `Headers`
object per response. Nothing else runs per call.
