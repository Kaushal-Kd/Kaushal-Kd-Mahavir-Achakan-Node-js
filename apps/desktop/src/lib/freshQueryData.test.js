import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isAwaitingFreshData } from './freshQueryData.js';

test('hides cached data while the fetch started on open is running', () => {
  assert.equal(isAwaitingFreshData({ fetchStatus: 'fetching', dataUpdatedAt: 900 }, 1000), true);
  assert.equal(isAwaitingFreshData({ fetchStatus: 'fetching', dataUpdatedAt: 0 }, 1000), true);
});

test('shows data fetched after opening even while a later refetch runs', () => {
  assert.equal(isAwaitingFreshData({ fetchStatus: 'fetching', dataUpdatedAt: 1200 }, 1000), false);
  assert.equal(isAwaitingFreshData({ fetchStatus: 'idle', dataUpdatedAt: 1200 }, 1000), false);
});

test('offline (paused) or finished fetch falls back to the cache', () => {
  assert.equal(isAwaitingFreshData({ fetchStatus: 'paused', dataUpdatedAt: 900 }, 1000), false);
  assert.equal(isAwaitingFreshData({ fetchStatus: 'idle', dataUpdatedAt: 900 }, 1000), false);
  assert.equal(isAwaitingFreshData(null, 1000), false);
});
