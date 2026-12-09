import assert from 'node:assert/strict';
import test from 'node:test';

import { buildDeliveryPdfColumnsFromView } from './deliveryPdfColumns.js';

test('ticked "next booking" column reaches the delivery print', () => {
  const { columns } = buildDeliveryPdfColumnsFromView([
    { key: 'order_number' },
    { key: 'nearest_next_booking', header: 'next booking' },
    { key: 'actions' },
  ]);
  assert.deepEqual(
    columns.map((c) => c.key),
    ['order_number', 'nearest_next_booking']
  );
  const col = columns[1];
  assert.equal(col.header, 'next booking');
  assert.equal(col.get({ next_booking_alerts: [] }), '—');
  assert.notEqual(col.get({ next_booking_alerts: [{ next_pickup_date: '2026-12-20' }] }), '—');
});
