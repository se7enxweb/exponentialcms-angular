# Revalidation (deep dive)

**What this is.** How pages tagged by this package are purged when editors change content: the webhook route in the
Angular SSR server, the CDN purge, and the event-to-tag mapping. **When to use it.** Pages rendered on demand behind a
CDN that purges by tag.

Quick example, the route in `server.ts` (any server that gives you a Web `Request`):

```ts
import { createWebhookReceiver, webhookResponse } from '@exponentialcms/client';

declare const cdn: { purgeTags(tags: string[]): Promise<void> };
const receive = createWebhookReceiver({
  secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me',
  invalidate: (tags) => cdn.purgeTags(tags),
});

export async function revalidate(incoming: Request): Promise<Response> {
  return webhookResponse(await receive(incoming));
}
```

## The loop

1. A page rendered on demand runs its queries; this package merges every answer's cache tags into the page's
   `Cache-Tag` header (`RESPONSE_INIT`).
2. The CDN keeps the page under those tags.
3. An editor publishes; Exponential's event journal sends a webhook to your route.
4. The receiver verifies it and turns the event into tags (`c312`, `l868`, `pl556`, `l556`, `p556`, and `dq` for
   searches), the same names the page carries.
5. You ask the CDN to purge those tags.

## Setting up the webhook

```bash
./console exp:graphql:webhooks --add=front --url=https://www.example.com/api/revalidate \
    --events=publish,update,move,hide,reveal,trash,delete,clear --apply
```

Put the signing secret it shows once into the server's environment (`EXPONENTIAL_WEBHOOK_SECRET`).

## Express (the default `server.ts` of Angular SSR)

Express gives a Node request, not a Web `Request`. Convert it, keeping the raw body:

```ts
import express from 'express';
import { createWebhookReceiver } from '@exponentialcms/client';

declare const cdn: { purgeTags(tags: string[]): Promise<void> };
const receive = createWebhookReceiver({ secret: process.env['EXPONENTIAL_WEBHOOK_SECRET'] ?? 'set-me', invalidate: (tags) => cdn.purgeTags(tags) });
const app = express();

app.post('/api/revalidate', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
  const outcome = await receive(new Request(`https://${req.headers.host ?? 'localhost'}${req.url}`, { method: 'POST', headers, body: new Uint8Array(req.body as Buffer) }));
  res.status(outcome.status).send('reason' in outcome ? outcome.reason : '');
});
```

`@exponentialcms/node` has ready middleware for Express and Fastify.

## What is not purged

- **Prerendered routes** carry no tags (no `RESPONSE_INIT`); rebuild them, or render them on demand.
- **Pages over `maxCacheTags`** carry only `ez-all`, which every change purges.
- **Search results** (`dq`): tag-based purging cannot know which searches changed; give such pages a short lifetime.
- **TransferState in cached HTML** is purged with the page, since it is part of it.
