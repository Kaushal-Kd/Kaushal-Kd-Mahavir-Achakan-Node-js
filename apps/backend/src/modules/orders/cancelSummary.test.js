import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cancelChangeSummary } from './service.js';

test('the cancel log says where the paid money went', () => {
  assert.equal(
    cancelChangeSummary({ refund: 500, creditNote: 0, keptAsIncome: 500 }),
    'Order cancelled (refund 500, kept as income 500)'
  );
  assert.equal(
    cancelChangeSummary({ refund: 500, creditNote: 500, keptAsIncome: 0 }),
    'Order cancelled (refund 500, credit note 500)'
  );
  assert.equal(cancelChangeSummary({ refund: 0, creditNote: 0, keptAsIncome: 0 }), 'Order cancelled');
});
