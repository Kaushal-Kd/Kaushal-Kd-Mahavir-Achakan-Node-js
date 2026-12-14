import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyManualDeliveredAt } from './service.js';

function fakeTrx() {
  const calls = [];
  const builder = (table) => {
    const q = {
      where: () => q,
      whereIn: (col, ids) => {
        calls.push({ table, ids });
        return q;
      },
      update: (patch) => {
        calls.push({ table, patch });
        return Promise.resolve(1);
      },
      first: () => Promise.resolve({ status: 'delivered' }),
    };
    return q;
  };
  return { trx: builder, calls };
}

test('rejects a delivery time in the future', async () => {
  const { trx } = fakeTrx();
  const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  await assert.rejects(() => applyManualDeliveredAt(trx, 's', 'o', future, []), /future/);
});

test('stamps delivered product lines and the handed-over order', async () => {
  const { trx, calls } = fakeTrx();
  const at = '2026-12-13T05:00:00.000Z';
  await applyManualDeliveredAt(trx, 's', 'o', at, [
    { item_id: 'i1', item_type: 'item', field: 'delivered', value: true },
    { item_id: 'a1', item_type: 'accessory', field: 'delivered', value: true },
    { item_id: 'i2', item_type: 'item', field: 'prepared', value: true },
  ]);
  assert.deepEqual(calls.find((c) => c.ids)?.ids, ['i1']);
  const updates = calls.filter((c) => c.patch).map((c) => [c.table, c.patch.delivered_at.toISOString()]);
  assert.deepEqual(updates, [
    ['order_items', at],
    ['orders', at],
  ]);
});
