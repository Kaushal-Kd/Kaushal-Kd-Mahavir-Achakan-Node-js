import { accessoryRentableQty, washingHoldQtyForPickupWindow } from '@wrs/shared';

import knex from '../../db/knex.js';
import { sqlStageFlagFalsy, sqlStageFlagTruthy } from '../../lib/stageFlagsSql.js';

import { applyAccessoryRentOverlap } from './accessoryStockMetrics.js';

const qtyById = (rows, key = 'qty') =>
  new Map(rows.map((row) => [row.accessory_id, Number(row[key] || 0)]));

/**
 * Expected rent stock of one accessory on a date. Pieces due back before that date count as in stock.
 * `left` is negative when the bookings need more pieces than there will be.
 */
export function expectedAccessoryStock(row, { goingOut = 0, stillOut = 0, late = 0, washing = 0 }) {
  const expected = accessoryRentableQty(row) - stillOut - late - washing;
  return {
    stock_expected: Math.max(0, expected),
    stock_going_out: goingOut,
    stock_left: expected - goingOut,
  };
}

/**
 * Movement of every accessory of the shop on a date.
 * @param {string} shopId
 * @param {string} date YYYY-MM-DD, today or later
 * @param {string} today YYYY-MM-DD
 * @returns {Promise<(accessoryId: string) => { goingOut: number, stillOut: number, late: number, washing: number }>}
 */
export async function loadAccessoryMovementOnDate(shopId, date, today) {
  const isToday = date <= today;
  const booked = knex('order_accessories as oa').join('orders as o', 'o.id', 'oa.order_id');
  applyAccessoryRentOverlap(booked, shopId, date, date);
  booked
    .whereRaw(`(${sqlStageFlagFalsy('oa.stage_flags', '$.received')})`)
    .groupBy('oa.accessory_id')
    .select('oa.accessory_id')
    .select(
      knex.raw('SUM(CASE WHEN o.pickup_date = ? THEN oa.qty ELSE 0 END) as going_out', [date]),
      knex.raw('SUM(CASE WHEN o.pickup_date < ? THEN oa.qty ELSE 0 END) as still_out', [date])
    );

  // Overdue pieces are missing today; a later date assumes they are back by then.
  const overdue = isToday
    ? knex('order_accessories as oa')
        .join('orders as o', 'o.id', 'oa.order_id')
        .where({ 'oa.shop_id': shopId, 'o.is_deleted': false, 'oa.type': 'rent' })
        .whereNot('o.status', 'cancelled')
        .whereRaw('COALESCE(o.return_date, o.pickup_date) < ?', [date])
        .whereRaw(`(${sqlStageFlagTruthy('oa.stage_flags', '$.delivered')})`)
        .whereRaw(`(${sqlStageFlagFalsy('oa.stage_flags', '$.received')})`)
        .groupBy('oa.accessory_id')
        .select('oa.accessory_id')
        .sum({ qty: 'oa.qty' })
    : [];
  const queued = isToday
    ? knex('washing_queue')
        .where({ shop_id: shopId, item_kind: 'accessory' })
        .groupBy('accessory_id')
        .select('accessory_id')
        .sum({ qty: 'qty' })
    : [];
  const inLaundry = isToday
    ? knex('laundry_job_accessories')
        .where({ shop_id: shopId, status: 'in_washing' })
        .groupBy('accessory_id')
        .select('accessory_id')
        .sum({ qty: 'qty' })
    : [];

  const [bookedRows, lateRows, queueRows, laundryRows] = await Promise.all([
    booked,
    overdue,
    queued,
    inLaundry,
  ]);
  const goingOut = qtyById(bookedRows, 'going_out');
  const stillOut = qtyById(bookedRows, 'still_out');
  const late = qtyById(lateRows);
  const queue = qtyById(queueRows);
  const laundry = qtyById(laundryRows);
  return (id) => ({
    goingOut: goingOut.get(id) || 0,
    stillOut: stillOut.get(id) || 0,
    late: late.get(id) || 0,
    washing: washingHoldQtyForPickupWindow(
      (queue.get(id) || 0) + (laundry.get(id) || 0),
      date,
      today
    ),
  });
}
