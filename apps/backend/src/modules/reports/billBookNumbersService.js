import { normalizeSqlDateToIso } from '@wrs/shared';

import knex from '../../db/knex.js';

const MAX_ROWS = 5000;

/**
 * Bookings that carry a paper bill-book number, for the date-wise register print.
 * @param {string} shopId
 * @param {{ from: string, to: string, date_field: 'pickup_date'|'booking_date', include_cancelled: boolean }} query
 */
export async function listBillBookNumbers(shopId, query) {
  const dateCol = query.date_field === 'booking_date' ? 'o.booking_date' : 'o.pickup_date';
  const qb = knex('orders as o')
    .leftJoin('customers as c', 'c.id', 'o.customer_id')
    .where('o.shop_id', shopId)
    .where('o.is_deleted', false)
    .whereNotNull('o.bill_book_no')
    .whereRaw("TRIM(o.bill_book_no) <> ''")
    .whereBetween(dateCol, [query.from, query.to])
    .select(
      'o.id',
      'o.order_number',
      'o.bill_book_no',
      'o.booking_date',
      'o.pickup_date',
      'o.delivery_time',
      'o.status',
      knex.raw("COALESCE(NULLIF(TRIM(c.name), ''), o.pickup_name, '') as customer_name")
    )
    .orderBy(dateCol, 'asc')
    .limit(MAX_ROWS);
  if (!query.include_cancelled) qb.whereNot('o.status', 'cancelled');
  const rows = await qb;
  return rows.map((r) => ({
    id: r.id,
    order_number: r.order_number,
    bill_book_no: String(r.bill_book_no || '').trim(),
    booking_date: normalizeSqlDateToIso(r.booking_date) || '',
    pickup_date: normalizeSqlDateToIso(r.pickup_date) || '',
    delivery_time: r.delivery_time || '',
    status: r.status,
    customer_name: String(r.customer_name || '').trim(),
  }));
}
