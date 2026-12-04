// The revalidation route of an Angular SSR server (server.ts): the client's webhook receiver purges the CDN by the
// tags the pages carry.
import assert from 'node:assert/strict';
import { createWebhookReceiver, signWebhook, webhookResponse } from '@exponentialcms/client';
import { show } from '../_mock/site.js';

const purged: string[][] = [];
const cdn = { purgeTags: async (tags: string[]) => void purged.push(tags) };
const receive = createWebhookReceiver({ secret: 'the-signing-secret', invalidate: (tags) => cdn.purgeTags(tags) });

// in server.ts, before AngularAppEngine handles the request:
async function handle(request: Request): Promise<Response | null> {
  if (new URL(request.url).pathname === '/api/revalidate') return webhookResponse(await receive(request));
  return null; // let Angular render it
}

const body = JSON.stringify({ data: { contentEvent: { id: 'e1', event: 'update', time: '2026-12-04T10:00:00Z', objectId: 312, nodeIds: [868], parentNodeIds: [556] } }, extensions: { schema: 'exp-graphql-webhook/1', webhook: 'front', delivery: 'd1', attempt: 1 } });
const timestamp = String(Math.floor(Date.now() / 1000));
const response = await handle(new Request('https://www.example.com/api/revalidate', {
  method: 'POST',
  body,
  headers: { 'X-Exponential-Timestamp': timestamp, 'X-Exponential-Signature': await signWebhook('the-signing-secret', timestamp, body), 'X-Exponential-Delivery': 'd1' },
}));
show(response?.status, purged);
assert.equal(response?.status, 204);
assert.deepEqual(purged, [['c312', 'l868', 'pl556', 'l556', 'p556', 'dq']]);
assert.equal(await handle(new Request('https://www.example.com/news')), null);
