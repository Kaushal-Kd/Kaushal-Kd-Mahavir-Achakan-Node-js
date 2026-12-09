import assert from 'node:assert/strict';
import test from 'node:test';
import { rollupOrderStatus } from './orderStatusRollup.js';

const done = { item_to_collect: true, prepared: true, delivered: true, received: false };
const none = { prepared: false, delivered: false, received: false };

test('unticked sell accessory does not hold a fully delivered rent order at item_to_collect', () => {
  const items = [{ type: 'rent', stage_flags: done }];
  const accessories = [
    { type: 'rent', stage_flags: done },
    { type: 'sell', stage_flags: none },
  ];
  assert.equal(rollupOrderStatus(items, accessories), 'delivered');
});

test('undelivered rent accessory still holds the order back', () => {
  const items = [{ type: 'rent', stage_flags: done }];
  assert.equal(rollupOrderStatus(items, [{ type: 'rent', stage_flags: none }]), 'item_to_collect');
});

test('sell-only order still rolls up from its own lines', () => {
  assert.equal(rollupOrderStatus([], [{ type: 'sell', stage_flags: none }]), 'booked');
  assert.equal(
    rollupOrderStatus(
      [],
      [{ type: 'sell', stage_flags: { ...none, prepared: true, delivered: true } }]
    ),
    'delivered'
  );
});

test('all rent products received returns the order', () => {
  const items = [{ type: 'rent', stage_flags: { ...done, received: true } }];
  assert.equal(rollupOrderStatus(items, [{ type: 'rent', stage_flags: done }]), 'returned');
  assert.equal(rollupOrderStatus(items, [], { hasProductIssue: true }), 'delivered');
});
