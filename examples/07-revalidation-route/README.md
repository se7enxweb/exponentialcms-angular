# 07: The revalidation route

**Shows:** how the cache tags this package writes on pages are purged: a webhook route in the Angular SSR server
(`server.ts`) with `createWebhookReceiver()` of `@exponentialcms/client`, which turns each event into the same tags.

```bash
npm run build && npm run examples -- 07
```

This package has no route of its own; the client's receiver is framework-neutral and takes the Web `Request` that
`AngularAppEngine` also works with. See [docs/revalidation.md](../../docs/revalidation.md).
