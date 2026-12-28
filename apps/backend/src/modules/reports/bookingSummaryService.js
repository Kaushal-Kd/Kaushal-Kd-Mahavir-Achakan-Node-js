import { round2 } from '@wrs/shared';

import knex from '../../db/knex.js';

const PERIOD_SQL = {
  day: "DATE_FORMAT(o.booking_date, '%Y-%m-%d')",
  month: "DATE_FORMAT(o.booking_date, '%Y-%m')",
};
const LIVE = "o.status <> 'cancelled'";
const CANCELLED = "o.status = 'cancelled'";

const amount = (value) => round2(Number(value || 0));
const count = (value) => Number(value || 0);

function bookingsIn(shopId, { from, to }) {
  return knex('orders as o')
    .where({ 'o.shop_id': shopId, 'o.is_deleted': false })
    .whereNot('o.status', 'draft')
    .whereBetween('o.booking_date', [from, to]);
}

function sumWhen(condition, value, alias) {
  return knex.raw(`SUM(CASE WHEN ${condition} THEN ${value} ELSE 0 END) as ${alias}`);
}

/**
 * Booking money for the bookings made in a period. Cancelled bookings are counted only in the
 * cancelled figures, so total = received + pending - extra received.
 * @param {string} shopId
 * @param {{ from: string, to: string, group: 'day'|'month' }} query
 */
export async function getBookingSummary(shopId, query) {
  const period = PERIOD_SQL[query.group];
  const [rows, payments] = await Promise.all([
    bookingsIn(shopId, query)
      .select(
        knex.raw(`${period} as period`),
        sumWhen(LIVE, '1', 'bookings'),
        sumWhen(LIVE, 'o.total_amount', 'booking_total'),
        sumWhen(LIVE, 'o.paid_amount', 'received'),
        sumWhen(LIVE, 'GREATEST(o.balance, 0)', 'pending'),
        sumWhen(LIVE, 'GREATEST(-o.balance, 0)', 'extra_received'),
        sumWhen(LIVE, 'o.discount_total', 'discount'),
        sumWhen(`${LIVE} AND o.discount_total > 0`, '1', 'discount_bookings'),
        sumWhen(CANCELLED, '1', 'cancelled'),
        sumWhen(CANCELLED, 'o.total_amount', 'cancelled_total')
      )
      .groupByRaw(period)
      .orderBy('period', 'desc'),
    bookingsIn(shopId, query)
      .join('payments as p', function joinPayments() {
        this.on('p.order_id', '=', 'o.id').andOn('p.shop_id', '=', 'o.shop_id');
      })
      .where('p.is_deleted', false)
      .select(
        sumWhen(`${LIVE} AND p.category = 'advance'`, 'p.amount', 'advance_at_booking'),
        sumWhen(`${CANCELLED} AND p.category = 'refund'`, 'p.amount', 'cancelled_refund'),
        sumWhen(
          `${CANCELLED} AND p.category = 'credit_note_issue'`,
          'p.amount',
          'cancelled_credit_note'
        )
      )
      .first(),
  ]);

  const periods = rows.map((row) => ({
    period: row.period,
    bookings: count(row.bookings),
    booking_total: amount(row.booking_total),
    received: amount(row.received),
    pending: amount(row.pending),
    extra_received: amount(row.extra_received),
    discount: amount(row.discount),
    discount_bookings: count(row.discount_bookings),
    cancelled: count(row.cancelled),
    cancelled_total: amount(row.cancelled_total),
  }));

  return { from: query.from, to: query.to, group: query.group, totals: totalsOf(periods, payments), periods };
}

/** Exported for tests. */
export function totalsOf(periods, payments) {
  const sum = (key) => round2(periods.reduce((total, row) => total + row[key], 0));
  const received = sum('received');
  const advanceAtBooking = amount(payments?.advance_at_booking);
  return {
    bookings: sum('bookings'),
    booking_total: sum('booking_total'),
    received,
    advance_at_booking: advanceAtBooking,
    received_later: round2(received - advanceAtBooking),
    pending: sum('pending'),
    extra_received: sum('extra_received'),
    discount: sum('discount'),
    discount_bookings: sum('discount_bookings'),
    cancelled: sum('cancelled'),
    cancelled_total: sum('cancelled_total'),
    cancelled_refund: amount(payments?.cancelled_refund),
    cancelled_credit_note: amount(payments?.cancelled_credit_note),
  };
}
