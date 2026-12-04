// provideExponential() with each kind of argument, injectExponential(), and the two injection tokens.
import assert from 'node:assert/strict';
import { InjectionToken, inject, runInInjectionContext, type ApplicationConfig } from '@angular/core';
import { createClient } from '@exponentialcms/client';
import { EXPONENTIAL_CLIENT, EXPONENTIAL_OPTIONS, injectExponential, provideExponential } from '@exponentialcms/angular';
import { environment } from '../_mock/angular.js';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({ operations: { Where: () => ({ data: { siteaccess: { name: 'site' } } }) } });

// 1. the options of createClient(): the integration makes the client (lazily, on first inject)
const appConfig: ApplicationConfig = {
  providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site', fetch: site.fetch })],
};
const app = environment(appConfig.providers);
const made = runInInjectionContext(app, () => injectExponential());
assert.equal(made.endpoint, 'https://www.example.com/api/graphql');
assert.deepEqual(await made.request('query Where { siteaccess { name } }'), { siteaccess: { name: 'site' } });
// one client per injector: injecting again gives the same instance
assert.equal(runInInjectionContext(app, () => injectExponential()), made);

// 2. a client you made yourself
const own = createClient({ url: 'https://www.example.com', fetch: site.fetch });
assert.equal(runInInjectionContext(environment([provideExponential(own)]), () => injectExponential()), own);

// 3. a factory, which may inject a configuration token
const SITEACCESS = new InjectionToken<string>('siteaccess');
const fromFactory = runInInjectionContext(
  environment([
    { provide: SITEACCESS, useValue: 'ger' },
    provideExponential(() => createClient({ url: 'https://www.example.com', siteaccess: inject(SITEACCESS), fetch: site.fetch })),
  ]),
  () => injectExponential(),
);
await fromFactory.request('query Where { siteaccess { name } }');
assert.equal(site.requests.at(-1)?.headers.get('X-Siteaccess'), 'ger');

// the tokens: EXPONENTIAL_CLIENT is the client, EXPONENTIAL_OPTIONS the resolved options
const tuned = environment([provideExponential(own, { cacheTagHeader: 'Surrogate-Key' })]);
assert.equal(runInInjectionContext(tuned, () => inject(EXPONENTIAL_CLIENT)), own);
const options = runInInjectionContext(tuned, () => inject(EXPONENTIAL_OPTIONS));
show(options);
assert.deepEqual(options, { cacheTagHeader: 'Surrogate-Key', maxCacheTags: 500, cacheTagPrefix: '', transferState: true });
// no options: the defaults
assert.deepEqual(runInInjectionContext(environment([provideExponential(own)]), () => inject(EXPONENTIAL_OPTIONS)), { cacheTagHeader: 'Cache-Tag', maxCacheTags: 500, cacheTagPrefix: '', transferState: true });
// without provideExponential() there is no client: injecting it fails
assert.throws(() => runInInjectionContext(environment([]), () => injectExponential()), /ExponentialClient/);
// and outside an injection context it fails too
assert.throws(() => injectExponential(), /NG0203|injection context/);
