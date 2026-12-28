import assert from 'node:assert/strict';
import { test } from 'node:test';

import { totalsOf } from './bookingSummaryService.js';

const row = (over) => ({
  bookings: 0, booking_total: 0, received: 0, pending: 0, extra_received: 0,
  discount: 0, discount_bookings: 0, cancelled: 0, cancelled_total: 0, ...over,
});

test('periods add up and received splits into booking advance and later payments', () => {
  const totals = totalsOf(
    [
      row({ bookings: 2, booking_total: 1000.1, received: 600, pending: 450.1, extra_received: 50, discount: 20 }),
      row({ bookings: 1, booking_total: 500, received: 500, cancelled: 1, cancelled_total: 300 }),
    ],
    { advance_at_booking: '700.00', cancelled_refund: null }
  );
  assert.equal(totals.bookings, 3);
  assert.equal(totals.received_later, 400);
  assert.equal(totals.cancelled_total, 300);
  assert.equal(totals.cancelled_refund, 0);
  assert.equal(
    totals.booking_total,
    Math.round((totals.received + totals.pending - totals.extra_received) * 100) / 100
  );
});
