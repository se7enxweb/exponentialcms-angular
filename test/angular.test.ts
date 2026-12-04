import { test } from 'node:test';
import assert from 'node:assert/strict';
import {

  Injector,
  ApplicationRef,
  PLATFORM_ID,
  PendingTasks,
  RESPONSE_INIT,
  TransferState,
  createEnvironmentInjector,
  makeStateKey,
  runInInjectionContext,
  type EnvironmentInjector,
  type Provider,
  type EnvironmentProviders,
} from '@angular/core';
import { createClient } from '@exponentialcms/client';
import { EXPONENTIAL_CLIENT, injectExponential, injectExponentialQuery, injectTransferredAnswer, provideExponential, queryKey } from '../src/index.js';

/** A fetch that answers like the site and counts its calls; the purge tags in X-Exponential-Cache-Tags. */
function site(tags: string[]) {
  const calls: string[] = [];
  const fetch = async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { variables?: { id?: number } };
    calls.push(JSON.stringify(body.variables ?? {}));
    return new Response(JSON.stringify({ data: { node: { id: body.variables?.id ?? 0 } } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'X-Exponential-Cache-Tags': tags.shift() ?? 'ez-all' },
    });
  };
  return { calls, client: createClient({ url: 'https://www.example.com', fetch }) };
}

function injector(providers: (Provider | EnvironmentProviders)[]): EnvironmentInjector {
  return createEnvironmentInjector(providers, Injector.NULL as unknown as EnvironmentInjector);
}

const NODE = 'query ($id: Int) { node(id: $id) { id } }';

test('the client as a provider: a client, its options, or a factory', () => {
  const { client } = site([]);
  assert.equal(runInInjectionContext(injector([provideExponential(client)]), () => injectExponential()), client);
  const made = runInInjectionContext(injector([provideExponential({ url: 'https://www.example.com' })]), () => injectExponential());
  assert.equal(typeof made.execute, 'function');
  assert.equal(runInInjectionContext(injector([provideExponential(() => client)]), () => injectExponential()), client);
  assert.equal(runInInjectionContext(injector([provideExponential(client)]), () => injectExponential()), runInInjectionContext(injector([{ provide: EXPONENTIAL_CLIENT, useValue: client }]), () => injectExponential()));
});

test('on the server: answers kept in TransferState, the purge tags of every answer on the page', async () => {
  const { client, calls } = site(['ez-all, c1, l2', 'ez-all, c3']);
  const state = new TransferState();
  const init: ResponseInit = { status: 200, headers: new Headers({ 'Content-Type': 'text/html' }) };
  const env = injector([provideExponential(client), { provide: PLATFORM_ID, useValue: 'server' }, { provide: TransferState, useValue: state },
    { provide: RESPONSE_INIT, useValue: init }]);
  const query = runInInjectionContext(env, () => injectExponentialQuery());
  // a second component with its own query function adds to the same page
  const other = runInInjectionContext(env, () => injectExponentialQuery());
  assert.deepEqual(await query(NODE, { id: 7 }), { node: { id: 7 } });
  assert.deepEqual(await other(NODE, { id: 8 }), { node: { id: 8 } });
  assert.equal(calls.length, 2);
  assert.equal((init.headers as Headers).get('Cache-Tag'), 'ez-all,c1,l2,c3');
  assert.equal((init.headers as Headers).get('Content-Type'), 'text/html', 'the other headers stay');
  assert.deepEqual(state.get(makeStateKey(queryKey(NODE, { id: 7 })), null), { node: { id: 7 } });
});

test('in the browser: an answer of the server is used once, then the site is asked', async () => {
  const { client, calls } = site([]);
  const state = new TransferState();
  state.set(makeStateKey<{ node: { id: number } }>(queryKey(NODE, { id: 7 })), { node: { id: 70 } });
  const env = injector([provideExponential(client), { provide: PLATFORM_ID, useValue: 'browser' }, { provide: TransferState, useValue: state }]);
  const query = runInInjectionContext(env, () => injectExponentialQuery());
  assert.deepEqual(await query(NODE, { id: 7 }), { node: { id: 70 } }, 'from the server, no request');
  assert.equal(calls.length, 0);
  assert.deepEqual(await query(NODE, { id: 7 }), { node: { id: 7 } }, 'later: the site');
  assert.equal(calls.length, 1);
});

test('the key ignores the order of the variables; the limit of tags; TransferState can be switched off', async () => {
  assert.equal(queryKey(NODE, { a: 1, b: { c: 2, d: 3 } }), queryKey(NODE, { b: { d: 3, c: 2 }, a: 1 }));
  assert.notEqual(queryKey(NODE, { a: 1 }), queryKey(NODE, { a: 2 }));
  assert.notEqual(queryKey(NODE), queryKey('{ node(id: 2) { id } }'));

  const { client } = site(['ez-all, c1, c2', 'c3']);
  const state = new TransferState();
  const init: ResponseInit = {};
  const env = injector([provideExponential(client, { maxCacheTags: 2, cacheTagHeader: 'Surrogate-Key', transferState: false }),
    { provide: PLATFORM_ID, useValue: 'server' }, { provide: TransferState, useValue: state }, { provide: RESPONSE_INIT, useValue: init }]);
  const query = runInInjectionContext(env, () => injectExponentialQuery());
  await query(NODE, { id: 1 });
  assert.equal((init.headers as Headers).get('Surrogate-Key'), 'ez-all', 'over the limit: ez-all');
  await query(NODE, { id: 2 });
  assert.equal((init.headers as Headers).get('Surrogate-Key'), 'ez-all', 'and it stays so');
  assert.equal(state.isEmpty, true, 'nothing kept');
});

test('a server render waits for the query (a pending task), and the browser keeps answers until it is stable', async () => {
  let open = 0;
  let seenOpen = -1;
  const pending = { add: () => (open++, () => void open--) };
  let release: (value: { data: { node: { id: number } } }) => void = () => undefined;
  const client = createClient({
    url: 'https://www.example.com',
    fetch: async () => {
      seenOpen = open;
      return new Response(JSON.stringify(await new Promise((resolve) => (release = resolve))), { headers: { 'Content-Type': 'application/json' } });
    },
  });
  const env = injector([provideExponential(client), { provide: PLATFORM_ID, useValue: 'server' }, { provide: TransferState, useValue: new TransferState() },
    { provide: PendingTasks, useValue: pending }]);
  const answer = runInInjectionContext(env, () => injectExponentialQuery())(NODE, { id: 1 });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(seenOpen, 1, 'a pending task while the request runs');
  release({ data: { node: { id: 1 } } });
  assert.deepEqual(await answer, { node: { id: 1 } });
  assert.equal(open, 0, 'and none after');

  // the browser: two components read the same answer of the server before the application is stable
  const state = new TransferState();
  state.set(makeStateKey<{ node: { id: number } }>(queryKey(NODE, { id: 7 })), { node: { id: 70 } });
  let stable: () => void = () => undefined;
  const appRef = { whenStable: () => new Promise<void>((resolve) => (stable = resolve)) };
  const browser = injector([provideExponential(site([]).client), { provide: PLATFORM_ID, useValue: 'browser' }, { provide: TransferState, useValue: state },
    { provide: ApplicationRef, useValue: appRef }]);
  assert.deepEqual(runInInjectionContext(browser, () => injectTransferredAnswer(NODE, { id: 7 })), { node: { id: 70 } }, 'at once, no Promise');
  assert.deepEqual(await runInInjectionContext(browser, () => injectExponentialQuery())(NODE, { id: 7 }), { node: { id: 70 } }, 'a second component');
  stable();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.isEmpty, true, 'forgotten once stable');
  assert.equal(runInInjectionContext(browser, () => injectTransferredAnswer(NODE, { id: 7 })), undefined);
});
