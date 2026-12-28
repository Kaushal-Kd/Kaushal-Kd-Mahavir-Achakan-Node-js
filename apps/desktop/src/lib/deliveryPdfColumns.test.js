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

test('product notes print in their own column and not again under the product', () => {
  const booking = {
    items: [{ id: 'i1', code_snapshot: 'S-01', name_snapshot: 'Sherwani', qty: 1, tailor_notes: 'Tight waist' }],
    product_notes: [
      { code: 'S-01', tailor_notes: 'Tight waist', tailor_note_image: null },
      { code: 'S-02', tailor_notes: '', tailor_note_image: 'https://example.com/a.jpg' },
    ],
  };
  const pick = (keys) => buildDeliveryPdfColumnsFromView(keys.map((key) => ({ key }))).columns;

  const [details, notes] = pick(['product_qty', 'product_notes']);
  assert.equal(notes.get(booking), 'S-01: Tight waist\nS-02: (Photo note)');
  assert.doesNotMatch(details.get(booking), /Tight waist/);
  assert.equal(notes.get({ product_notes: [] }), '—');
  assert.equal(notes.get({ _row_kind: 'product', tailor_notes: 'Hem 2 inch' }), 'Hem 2 inch');

  const [onlyDetails] = pick(['product_qty']);
  assert.match(onlyDetails.get(booking), /Tight waist/);
});
