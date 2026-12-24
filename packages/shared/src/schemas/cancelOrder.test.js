import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cancelOrderBodySchema } from './creditNote.js';

test('cancel gives a credit note unless income is chosen', () => {
  assert.equal(cancelOrderBodySchema.parse({ credit_note_amount: 500 }).remaining_as, 'credit_note');
  assert.equal(cancelOrderBodySchema.parse({ remaining_as: 'income' }).credit_note_amount, 0);
});

test('money kept as income cannot also become a credit note', () => {
  const result = cancelOrderBodySchema.safeParse({ remaining_as: 'income', credit_note_amount: 500 });
  assert.equal(result.success, false);
});
