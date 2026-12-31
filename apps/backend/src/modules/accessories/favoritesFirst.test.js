import assert from 'node:assert/strict';
import { test } from 'node:test';

import knex from '../../db/knex.js';

import { orderFavoritesFirst } from './service.js';

test('favourites are ordered before the name, so paging cannot hide them', () => {
  const sql = orderFavoritesFirst(knex('accessories as a')).orderBy('a.name').limit(50).toString();
  assert.match(sql, /`fav`\.`shop_id` = `a`\.`shop_id`/);
  assert.match(sql, /order by fav\.accessory_id IS NULL, `a`\.`name` asc limit 50/);
});
