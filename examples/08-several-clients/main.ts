// Two siteaccesses in one application: a child injector with its own provideExponential().
import assert from 'node:assert/strict';
import { runInInjectionContext } from '@angular/core';
import { injectExponential, injectExponentialQuery, provideExponential } from '@exponentialcms/angular';
import { environment } from '../_mock/angular.js';
import { mockSite, show } from '../_mock/site.js';

const site = mockSite({ operations: { Where: (r) => ({ data: { siteaccess: { name: r.headers.get('X-Siteaccess') } } }) } });
const root = environment([provideExponential({ url: 'https://www.example.com', siteaccess: 'site', fetch: site.fetch })]);
// a lazy route (or a component's environment providers) with the German siteaccess
const german = environment([provideExponential({ url: 'https://www.example.com', siteaccess: 'ger', fetch: site.fetch })], root);

const en = await runInInjectionContext(root, () => injectExponentialQuery())<{ siteaccess: { name: string } }>('query Where { siteaccess { name } }');
const de = await runInInjectionContext(german, () => injectExponentialQuery())<{ siteaccess: { name: string } }>('query Where { siteaccess { name } }');
show(en, de);
assert.equal(en.siteaccess.name, 'site');
assert.equal(de.siteaccess.name, 'ger');
assert.notEqual(runInInjectionContext(root, () => injectExponential()), runInInjectionContext(german, () => injectExponential()));
