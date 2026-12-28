import assert from 'node:assert/strict';
import { test } from 'node:test';

import { expectedAccessoryStock } from './stockOnDate.js';

const safa = { qty: 100, spare_qty: 5, damaged_qty: 0 };

test('pieces out over the date are not in stock, and the rest covers the day', () => {
  assert.deepEqual(expectedAccessoryStock(safa, { goingOut: 50, stillOut: 20 }), {
    stock_expected: 75,
    stock_going_out: 50,
    stock_left: 25,
  });
});

test('a shortage shows how many pieces are missing', () => {
  const short = expectedAccessoryStock(safa, { goingOut: 60, stillOut: 40, late: 3, washing: 2 });
  assert.equal(short.stock_expected, 50);
  assert.equal(short.stock_left, -10);
  const overbooked = expectedAccessoryStock(safa, { goingOut: 1, stillOut: 97 });
  assert.equal(overbooked.stock_expected, 0);
  assert.equal(overbooked.stock_left, -3);
});
