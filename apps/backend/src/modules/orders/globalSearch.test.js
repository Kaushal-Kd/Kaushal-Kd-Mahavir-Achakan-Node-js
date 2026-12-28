import assert from 'node:assert/strict';
import { test } from 'node:test';

import knex from '../../db/knex.js';
import { applySalesListSearch } from '../sales/service.js';

import { applyOrderListSearch } from './service.js';

const orderSql = (searchIn) => {
  const qb = knex('orders as o');
  applyOrderListSearch(qb, '98765', searchIn);
  return qb.toString();
};
const saleSql = (searchIn) => applySalesListSearch(knex('sales as s'), '98765', searchIn).toString();

test('a chosen field is the only one searched', () => {
  assert.match(orderSql('mobile'), /`o`\.`contact_phone1` like '%98765%'/);
  assert.doesNotMatch(orderSql('mobile'), /order_number|order_items|address|bill_book_no/);
  assert.match(saleSql('mobile'), /`s`\.`contact_no` like '%98765%'/);
  assert.doesNotMatch(saleSql('mobile'), /sale_number|sale_items|address|bill_book_no/);
});

test('product code search looks at codes and not product names', () => {
  assert.match(orderSql('product_code'), /code_snapshot/);
  assert.doesNotMatch(orderSql('product_code'), /name_snapshot|order_number/);
  assert.match(saleSql('product_code'), /`p`\.`code`/);
  assert.doesNotMatch(saleSql('product_code'), /name_snapshot|sale_number/);
});

test('without a choice every field is searched as before', () => {
  for (const part of ['order_number', 'contact_phone1', 'contact_address', 'bill_book_no', 'name_snapshot', 'code_snapshot']) {
    assert.ok(orderSql().includes(part), part);
  }
  for (const part of ['sale_number', 'contact_no', 'address', 'bill_book_no', 'name_snapshot', 'code']) {
    assert.ok(saleSql('').includes(part), part);
  }
});
