# 03: A server render

**Shows:** what `injectExponentialQuery()` does on the server (`PLATFORM_ID` `server`): the answer goes into
`TransferState`, the answer's cache tags are merged into the `Cache-Tag` header of `RESPONSE_INIT`, and every request
is a `PendingTasks` task, so a zoneless render waits for it.

```bash
npm run build && npm run examples -- 03
```

- `RESPONSE_INIT` exists only for routes rendered on demand (`RenderMode.Server` with `AngularAppEngine`). Prerendered
  routes and the older `CommonEngine` have none: their pages carry no tags, but TransferState still works.
- Tags of every query of the page end up in one header, without duplicates, in the order they first appeared.
- A failed query throws, stores nothing, and releases its task. Decide in the component what the page shows then.
