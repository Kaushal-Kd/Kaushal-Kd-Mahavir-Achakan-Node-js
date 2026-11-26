import assert from 'node:assert/strict';
import { test } from 'node:test';

import { orderReferencesFromRow, summarizeOrderReferences } from './orderReferences.js';

test('summary lists every reference with its number', () => {
  assert.equal(
    summarizeOrderReferences([
      { name: ' PAVANBHAI ', number: '9825011111' },
      { name: '', number: '' },
      { name: 'RAVI', number: '' },
    ]),
    'PAVANBHAI (9825011111), RAVI'
  );
});

test('older bookings fall back to the single reference name', () => {
  assert.deepEqual(orderReferencesFromRow({ reference_name: 'PAVANBHAI' }), [
    { name: 'PAVANBHAI', number: '' },
  ]);
  assert.deepEqual(
    orderReferencesFromRow({ reference_details: '[{"name":"A","number":"1"}]', reference_name: 'A (1)' }),
    [{ name: 'A', number: '1' }]
  );
});
