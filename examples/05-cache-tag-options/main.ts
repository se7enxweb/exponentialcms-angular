// The options: the tag header (Fastly's Surrogate-Key joins with spaces), the tag limit (above it: ez-all, for the
// rest of the page), and switching TransferState off.
import assert from 'node:assert/strict';
import { TransferState, runInInjectionContext } from '@angular/core';
import { injectExponentialQuery, provideExponential } from '@exponentialcms/angular';
import { environment, serverProviders } from '../_mock/angular.js';
import { mockSite, show } from '../_mock/site.js';

let n = 0;
const site = mockSite({
  operations: {
    Small: () => ({ data: { ok: true }, cacheTags: ['ez-all', `c${++n}`] }),
    Big: () => ({ data: { ok: true }, cacheTags: ['ez-all', ...Array.from({ length: 40 }, (_, i) => `c${100 + i}`)] }),
  },
});

// Fastly: Surrogate-Key, space-separated
const fastlyInit: ResponseInit = {};
const fastly = environment([provideExponential({ url: 'https://www.example.com', fetch: site.fetch }, { cacheTagHeader: 'Surrogate-Key' }), ...serverProviders(new TransferState(), fastlyInit)]);
const q1 = runInInjectionContext(fastly, () => injectExponentialQuery());
await q1('query Small { ok }');
await q1('query Small { ok } ');
show((fastlyInit.headers as Headers).get('Surrogate-Key'));
assert.equal((fastlyInit.headers as Headers).get('Surrogate-Key'), 'ez-all c1 c2');

// the limit counts tags (not characters); above it the page names only ez-all, and stays so
const limitedInit: ResponseInit = {};
const limited = environment([provideExponential({ url: 'https://www.example.com', fetch: site.fetch }, { maxCacheTags: 20 }), ...serverProviders(new TransferState(), limitedInit)]);
const q2 = runInInjectionContext(limited, () => injectExponentialQuery());
await q2('query Big { ok }');
assert.equal((limitedInit.headers as Headers).get('Cache-Tag'), 'ez-all');
await q2('query Small { ok }');
assert.equal((limitedInit.headers as Headers).get('Cache-Tag'), 'ez-all', 'a later small answer does not bring tags back');

// transferState: false keeps nothing for the browser (and the browser reads nothing either)
const state = new TransferState();
const noTransfer = environment([provideExponential({ url: 'https://www.example.com', fetch: site.fetch }, { transferState: false }), ...serverProviders(state, {})]);
await runInInjectionContext(noTransfer, () => injectExponentialQuery())('query Small { ok }');
assert.equal(state.isEmpty, true);
