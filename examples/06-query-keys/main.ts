// queryKey(): the TransferState key of a query and its variables.
import assert from 'node:assert/strict';
import { gql } from '@exponentialcms/client';
import { queryKey } from '@exponentialcms/angular';
import { show } from '../_mock/site.js';

const NODE = 'query ($id: Int, $lang: String) { node(id: $id, language: $lang) { name } }';
const key = queryKey(NODE, { id: 7, lang: 'eng-US' });
show(key);
assert.match(key, /^exp:[0-9a-z]+:[0-9a-z]+$/);

// key order does not matter, at any depth
assert.equal(queryKey(NODE, { id: 7, lang: 'eng-US' }), queryKey(NODE, { lang: 'eng-US', id: 7 }));
assert.equal(queryKey(NODE, { f: { a: 1, b: [1, 2] } }), queryKey(NODE, { f: { b: [1, 2], a: 1 } }));
// array order does
assert.notEqual(queryKey(NODE, { f: [1, 2] }), queryKey(NODE, { f: [2, 1] }));
// no variables and {} are the same
assert.equal(queryKey(NODE), queryKey(NODE, {}));
// the text counts character by character: whitespace makes another key
assert.notEqual(queryKey(NODE), queryKey(NODE + ' '));
// a TypedDocument is its text
assert.equal(queryKey(gql`${NODE}`, { id: 1 }), queryKey(NODE, { id: 1 }));

// edge cases of JSON: undefined values disappear, and a Date has no keys of its own, so every Date is the same
assert.equal(queryKey(NODE, { id: 1, lang: undefined }), queryKey(NODE, { id: 1 }));
assert.equal(queryKey(NODE, { at: new Date(1) }), queryKey(NODE, { at: new Date(2) }), 'pass dates as ISO strings');
assert.notEqual(queryKey(NODE, { at: new Date(1).toISOString() }), queryKey(NODE, { at: new Date(2).toISOString() }));
