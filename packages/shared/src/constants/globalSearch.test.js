import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  GLOBAL_SEARCH_FIELDS,
  globalSearchFieldsLabel,
  parseGlobalSearchFields,
  toggleGlobalSearchField,
} from './globalSearch.js';

test('no field, unknown fields or every field all mean search everywhere', () => {
  assert.deepEqual(parseGlobalSearchFields(undefined), []);
  assert.deepEqual(parseGlobalSearchFields('nope,password'), []);
  assert.deepEqual(parseGlobalSearchFields(GLOBAL_SEARCH_FIELDS.map((f) => f.key)), []);
  assert.deepEqual(parseGlobalSearchFields('mobile,bill_no'), ['bill_no', 'mobile']);
});

test('picking narrows from all, and clearing the last pick goes back to all', () => {
  const one = toggleGlobalSearchField([], 'mobile');
  assert.deepEqual(one, ['mobile']);
  assert.equal(globalSearchFieldsLabel(one), 'Mobile No.');
  assert.equal(globalSearchFieldsLabel(toggleGlobalSearchField(one, 'name')), '2 fields');
  assert.deepEqual(toggleGlobalSearchField(one, 'mobile'), []);
  assert.equal(globalSearchFieldsLabel([]), 'All');
});
