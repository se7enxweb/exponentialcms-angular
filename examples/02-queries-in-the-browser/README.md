# 02: Queries in the browser

**Shows:** `injectExponentialQuery()` and the `ExponentialQuery` function type in a browser application without a
server render (or after the server's answers were used): each call sends a request, and the client's errors reach
your code unchanged.

```bash
npm run build && npm run examples -- 02
```

- Call `injectExponentialQuery()` in an injection context: a field initializer or the constructor of a component or
  service. The function it returns can be called anywhere later (event handlers, `ngOnInit`, effects).
- It takes a query and variables, nothing else. For request options (`signal`, `allowPartial`, `method`) or
  persisted queries, use the client: `injectExponential()`.
- The browser needs CORS on the site; see [docs/exponential-background.md](../../docs/exponential-background.md#cors-for-browsers-on-another-host).
