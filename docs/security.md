# Security

**What this is.** The security points of an Angular application on Exponential that this package touches: keys and
bundles, TransferState in HTML, private pages behind CDNs, rich text and images, and query text. **When to use
it.** Before production, and in reviews.

Quick example, a key that can only exist on the server:

```ts
import { InjectionToken, inject } from '@angular/core';
import { apiKey, createClient } from '@exponentialcms/client';
import { provideExponential } from '@exponentialcms/angular';

export const SERVER_KEY = new InjectionToken<string | null>('SERVER_KEY'); // provided only in app.config.server.ts
export const exponential = provideExponential(() => {
  const key = inject(SERVER_KEY, { optional: true });
  return createClient({ url: 'https://www.example.com', ...(key ? { auth: apiKey(key) } : {}) });
});
```

## Checklist

| Risk | What to do |
|---|---|
| a personal API key in the browser bundle | never pass a key in `provideExponential()` of `app.config.ts`; only in server-only providers from `process.env` |
| restricted content inlined into public HTML | `TransferState` is part of the page: render with a key only what visitors may see, or keep such pages private |
| a personal page in the CDN | a page whose `Cache-Control` is `private` or `no-store`, or that sets a cookie, is never tagged and keeps no CDN cache header; mark personal pages private before their queries run ([caching.md](caching.md#private-pages)) |
| user input in query text | always variables: `query(DOC, { alias })`, never string concatenation |
| rich text HTML | render with `ExpRichTextComponent`: it builds elements from the parsed tree and inserts no HTML string; never `bypassSecurityTrustHtml` on server HTML |
| image addresses | use `ExpImageComponent` or the client's `safeImageUrl()` / `imageAttributes()`; Angular sanitizes `[src]` too |
| forged webhooks | verify every webhook (`createWebhookReceiver`) before purging |
| secrets in logs | the client's middleware sees `Authorization`: redact |

## What the package itself does

- It reads no environment variables and stores nothing outside `TransferState` and the response headers.
- It writes only the header named by `cacheTagHeader`; tags come from the site's own header.
- It never sends credentials of its own: the provided client decides.

Report vulnerabilities privately to the maintainers (info@se7enx.com), not in a public issue.
