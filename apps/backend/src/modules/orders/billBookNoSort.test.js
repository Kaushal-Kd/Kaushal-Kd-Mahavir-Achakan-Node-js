import assert from 'node:assert/strict';
import { test } from 'node:test';

import knex from '../../db/knex.js';

import { applyBillBookNoSort } from './service.js';

const sorted = (sort) => {
  const qb = knex('orders as o');
  return { rest: applyBillBookNoSort(qb, sort), sql: qb.toString() };
};

test('bill book numbers sort as numbers, with blank ones last', () => {
  const bookings = sorted('-bill_book_no');
  assert.match(bookings.sql, /order by CAST\(.*AS UNSIGNED\) IS NULL, CAST\(.*AS UNSIGNED\) DESC$/);
  assert.equal(bookings.rest, '-o.created_at');

  const delivery = sorted('o.bill_book_no,o.bill_no');
  assert.match(delivery.sql, /AS UNSIGNED\) ASC$/);
  assert.equal(delivery.rest, 'o.bill_no');
});

test('every other sort is left alone', () => {
  assert.deepEqual(sorted('-created_at'), { rest: '-created_at', sql: sorted(undefined).sql });
  assert.equal(sorted(undefined).rest, undefined);
});
