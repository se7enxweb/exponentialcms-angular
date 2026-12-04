// injectExponentialQuery() in the browser without server answers: every call asks the site; errors are thrown.
import assert from 'node:assert/strict';
import { PLATFORM_ID, runInInjectionContext } from '@angular/core';
import { ExponentialGraphQLError, gql } from '@exponentialcms/client';
import { injectExponentialQuery, provideExponential, type ExponentialQuery } from '@exponentialcms/angular';
import { environment } from '../_mock/angular.js';
import { demo, mockSite, show } from '../_mock/site.js';

const site = mockSite({
  operations: {
    Latest: (request) => ({ data: { children: { nodes: demo.children.slice(0, Number(request.variables?.['limit'] ?? 3)) } } }),
    Forbidden: () => ({ errors: [{ message: 'not allowed', extensions: { code: 'FORBIDDEN' } }] }),
  },
});
const app = environment([provideExponential({ url: 'https://www.example.com', fetch: site.fetch }), { provide: PLATFORM_ID, useValue: 'browser' }]);

// in a component: `private readonly query = injectExponentialQuery();` (a field initializer is an injection context)
const query: ExponentialQuery = runInInjectionContext(app, () => injectExponentialQuery());

const Latest = gql<{ children: { nodes: { name: string }[] } }, { limit: number }>`
  query Latest($limit: Int) { children(parentId: 2, limit: $limit) { nodes { name } } }
`;
const first = await query(Latest, { limit: 2 });
const again = await query(Latest, { limit: 2 });
show(first.children.nodes.map((n) => n.name));
assert.equal(first.children.nodes.length, 2);
assert.deepEqual(again, first);
assert.equal(site.requests.length, 2, 'no TransferState: every call asks the site');

// errors of the client are thrown as they are
await assert.rejects(query('query Forbidden { x }'), (error) => error instanceof ExponentialGraphQLError && error.hasCode('FORBIDDEN'));
