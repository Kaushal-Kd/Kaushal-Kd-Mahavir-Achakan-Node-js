import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyManualDeliveredAt, applyManualReturnedAt, resolveManualCanceledAt } from './service.js';

function fakeTrx(orderRow = { status: 'delivered' }) {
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
      first: () => Promise.resolve(orderRow),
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

test('rejects a return time before the delivery time', async () => {
  const { trx } = fakeTrx({ status: 'returned', delivered_at: '2026-12-13T05:00:00.000Z' });
  await assert.rejects(
    () => applyManualReturnedAt(trx, 's', 'o', '2026-12-12T05:00:00.000Z', []),
    /before the delivery/
  );
});

test('stamps received product lines and the fully returned order', async () => {
  const { trx, calls } = fakeTrx({ status: 'returned', delivered_at: '2026-12-10T05:00:00.000Z' });
  const at = '2026-12-13T05:00:00.000Z';
  await applyManualReturnedAt(trx, 's', 'o', at, [
    { item_id: 'i1', item_type: 'item', field: 'received', value: true },
    { item_id: 'a1', item_type: 'accessory', field: 'received', value: true },
  ]);
  assert.deepEqual(calls.find((c) => c.ids)?.ids, ['i1']);
  const updates = calls.filter((c) => c.patch).map((c) => [c.table, Object.values(c.patch)[0].toISOString()]);
  assert.deepEqual(updates, [
    ['order_items', at],
    ['orders', at],
  ]);
});

test('manual cancel time: blank means now, rejects future and days before booking', () => {
  const order = { booking_date: new Date('2026-11-30T00:00:00.000Z') };
  assert.equal(resolveManualCanceledAt(null, order), null);
  const at = resolveManualCanceledAt('2026-12-01T05:30:00.000Z', order);
  assert.equal(at.toISOString(), '2026-12-01T05:30:00.000Z');
  assert.throws(
    () => resolveManualCanceledAt(new Date(Date.now() + 3600_000).toISOString(), order),
    /future/
  );
  assert.throws(() => resolveManualCanceledAt('2026-11-29T10:00:00.000Z', order), /before the booking/);
  assert.throws(() => resolveManualCanceledAt('not a date', order), /Invalid/);
});
