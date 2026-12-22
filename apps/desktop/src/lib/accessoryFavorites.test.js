import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyPendingFavorites,
  clearPendingFavorite,
  queuePendingFavorite,
  readPendingFavorites,
  sortFavoritesFirst,
} from './accessoryFavorites.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

test('starred accessories come first and the rest keep their order', () => {
  const rows = [{ id: 'a' }, { accessory_id: 'b' }, { id: 'c' }, { accessory_id: 'd' }];
  const sorted = sortFavoritesFirst(rows, new Set(['d', 'b']));
  assert.deepEqual(
    sorted.map((r) => r.id || r.accessory_id),
    ['b', 'd', 'a', 'c']
  );
  assert.equal(sortFavoritesFirst(rows, new Set()), rows);
  assert.equal(sortFavoritesFirst(rows, new Set(['zz'])), rows);
});

test('pending star changes survive until confirmed and apply per shop', () => {
  const storage = memoryStorage();
  queuePendingFavorite({ shopId: 's1', id: 'x', favorite: true }, storage);
  queuePendingFavorite({ shopId: 's1', id: 'y', favorite: false }, storage);
  queuePendingFavorite({ shopId: 's2', id: 'z', favorite: true }, storage);
  const set = applyPendingFavorites(['y', 'w'], 's1', readPendingFavorites(storage));
  assert.deepEqual([...set].sort(), ['w', 'x']);

  queuePendingFavorite({ shopId: 's1', id: 'x', favorite: false }, storage);
  clearPendingFavorite({ shopId: 's1', id: 'x', favorite: true }, storage);
  assert.equal(readPendingFavorites(storage).filter((p) => p.id === 'x').length, 1);
  clearPendingFavorite({ shopId: 's1', id: 'x', favorite: false }, storage);
  assert.equal(readPendingFavorites(storage).length, 2);
});
