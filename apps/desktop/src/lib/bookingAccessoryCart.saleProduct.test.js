import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lineBookingSection, productLineIsSaleOnly } from './bookingAccessoryCart.js';

test('a rented product stays in Rent whatever type its accessories are', () => {
  const sellAcc = { accessory_id: 'a1', selected: true, type: 'sell' };
  const rentAcc = { accessory_id: 'a2', selected: true, type: 'rent' };
  const product = { line_id: 'p1', type: 'rent', accessories: [sellAcc] };
  assert.equal(productLineIsSaleOnly(product), false);
  assert.equal(lineBookingSection(product), 'rent_product');
  const withRent = { ...product, accessories: [sellAcc, rentAcc] };
  assert.equal(lineBookingSection(withRent), 'rent_product');
  assert.equal(withRent.accessories[0].type, 'sell');
});

test('a sold product stays in Sale when rent accessories are added', () => {
  const product = { line_id: 'p2', type: 'sell', accessories: [{ selected: true, type: 'rent' }] };
  assert.equal(productLineIsSaleOnly(product), true);
  assert.equal(lineBookingSection(product), 'sale_product');
  assert.equal(productLineIsSaleOnly({ line_kind: 'standalone_accessory', type: 'sell' }), false);
});
