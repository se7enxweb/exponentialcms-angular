// The browser after a server render: answers come from TransferState at once (no request), are kept until the
// application is stable so every component of the first render finds them, then forgotten.
import assert from 'node:assert/strict';
import { PLATFORM_ID, TransferState, runInInjectionContext, signal } from '@angular/core';
import { injectExponentialQuery, injectTransferredAnswer, provideExponential } from '@exponentialcms/angular';
import { browserStateFrom, controllableAppRef, environment, serverProviders } from '../_mock/angular.js';
import { mockSite, show } from '../_mock/site.js';

type Data = { node: { name: string } | null };
const ARTICLE = 'query Article($id: Int) { node(id: $id) { name } }';
const site = mockSite({ operations: { Article: () => ({ data: { node: { name: 'Ten minutes of mobility' } } }) } });

// 1. the server render (see example 03)
const serverState = new TransferState();
const server = environment([provideExponential({ url: 'https://www.example.com', fetch: site.fetch }), ...serverProviders(serverState, {})]);
await runInInjectionContext(server, () => injectExponentialQuery())(ARTICLE, { id: 868 });
assert.equal(site.requests.length, 1);
// on the server there is never a transferred answer
assert.equal(runInInjectionContext(server, () => injectTransferredAnswer(ARTICLE, { id: 868 })), undefined);

// 2. the browser: Angular reads the page's TransferState; the application is not stable yet
const appRef = controllableAppRef();
const browser = environment([
  provideExponential({ url: 'https://www.example.com', fetch: site.fetch }),
  { provide: PLATFORM_ID, useValue: 'browser' },
  { provide: TransferState, useValue: browserStateFrom(serverState) },
  appRef.provider,
]);

// the component: a signal that starts with the server's answer, so hydration keeps the server's DOM
const article = runInInjectionContext(browser, () => {
  const value = signal(injectTransferredAnswer<Data>(ARTICLE, { id: 868 }));
  const query = injectExponentialQuery();
  if (!value()) void query<Data>(ARTICLE, { id: 868 }).then((data) => value.set(data));
  return value;
});
show(article());
assert.equal(article()?.node?.name, 'Ten minutes of mobility');
// a second component reads the same answer, still without a request
const second = await runInInjectionContext(browser, () => injectExponentialQuery())<Data>(ARTICLE, { id: 868 });
assert.equal(second.node?.name, 'Ten minutes of mobility');
assert.equal(site.requests.length, 1, 'no request in the browser so far');

// 3. stable: the entries are forgotten; later calls ask the site
await appRef.stable();
assert.equal(runInInjectionContext(browser, () => injectTransferredAnswer(ARTICLE, { id: 868 })), undefined);
await runInInjectionContext(browser, () => injectExponentialQuery())<Data>(ARTICLE, { id: 868 });
assert.equal(site.requests.length, 2);
