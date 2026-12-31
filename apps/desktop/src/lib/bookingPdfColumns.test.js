import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bookingPdfFilterText, buildBookingPdfColumnsFromView } from './bookingPdfColumns.js';
import { buildDeliveryPdfColumnsFromView } from './deliveryPdfColumns.js';

const view = ['status', 'order_number', 'linked_custom_order_number', 'balance', 'actions'].map(
  (key) => ({ key, header: key })
);

test('the bookings PDF prints the ticked columns, status included', () => {
  const { columns } = buildBookingPdfColumnsFromView(view);
  assert.deepEqual(
    columns.map((c) => c.key),
    ['status', 'order_number', 'linked_custom_order_number', 'balance']
  );
  assert.equal(columns[0].get({ status: 'booked' }), 'Booked');
  assert.equal(columns[2].get({ linked_custom_orders: [{ order_number: 'C-1' }] }), 'C-1');
  assert.equal(columns[2].get({}), '—');
});

test('the delivery PDF still leaves the status control out', () => {
  assert.ok(!buildDeliveryPdfColumnsFromView(view).columns.some((c) => c.key === 'status'));
});

test('the line under the title says what was filtered', () => {
  assert.equal(
    bookingPdfFilterText({ dateField: 'pickup_date', dateFrom: '2026-12-01', dateTo: '', count: 3 }),
    'Pickup from 01-12-2026 · All statuses · 3 booking(s)'
  );
});
