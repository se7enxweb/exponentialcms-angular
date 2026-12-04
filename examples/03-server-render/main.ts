// A server render: two components query, the answers go to TransferState, every cache tag to the page's headers,
// and each request is a pending task the render waits for.
import assert from 'node:assert/strict';
import { TransferState, makeStateKey, runInInjectionContext } from '@angular/core';
import { injectExponentialQuery, provideExponential, queryKey } from '@exponentialcms/angular';
import { countingPendingTasks, environment, serverProviders } from '../_mock/angular.js';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Article: () => ({ data: { node: { name: 'Ten minutes of mobility' } }, cacheTags: ['ez-all', 'c312', 'l868', 'pl556'] }),
    Menu: () => ({ data: { children: { nodes: [{ name: 'Fitness' }] } }, cacheTags: ['ez-all', 'pl2', 'c58'] }),
  },
});

const state = new TransferState();
// RESPONSE_INIT: what AngularAppEngine turns into the response of an on-demand rendered route
const init: ResponseInit = { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } };
const tasks = countingPendingTasks();
const app = environment([provideExponential({ url: 'https://www.example.com', fetch: site.fetch }), ...serverProviders(state, init), tasks.provider]);

const ARTICLE = 'query Article($id: Int) { node(id: $id) { name } }';
const MENU = 'query Menu { children(parentId: 2) { nodes { name } } }';
// two components of one page, each with its own query function
const articleQuery = runInInjectionContext(app, () => injectExponentialQuery());
const menuQuery = runInInjectionContext(app, () => injectExponentialQuery());
const pending = Promise.all([articleQuery(ARTICLE, { id: 868 }), menuQuery(MENU)]);
assert.equal(tasks.open(), 2, 'both requests hold the render open');
await pending;
assert.equal(tasks.open(), 0);

const headers = init.headers as Headers;
show(headers.get('Cache-Tag'));
assert.ok(headers instanceof Headers, 'a plain headers object is replaced by Headers');
assert.equal(headers.get('Cache-Tag'), 'ez-all,c312,l868,pl556,pl2,c58');
assert.equal(headers.get('Content-Type'), 'text/html; charset=utf-8', 'other headers stay');

// the answers are in TransferState under their query keys: Angular serializes them into the page
assert.deepEqual(state.get(makeStateKey(queryKey(ARTICLE, { id: 868 })), null), { node: { name: 'Ten minutes of mobility' } });
assert.equal(Object.keys(JSON.parse(state.toJson()) as object).length, 2);

// a failed query stores nothing and releases its task
const failing = mockSite({ operations: { Broken: () => ({ status: 502, text: 'Bad gateway' }) } });
const app2 = environment([provideExponential({ url: 'https://www.example.com', fetch: failing.fetch, retry: false }), ...serverProviders(new TransferState(), {}), tasks.provider]);
await assert.rejects(runInInjectionContext(app2, () => injectExponentialQuery())('query Broken { x }'));
assert.equal(tasks.open(), 0);
