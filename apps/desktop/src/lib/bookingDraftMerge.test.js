import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mergeServerDrafts } from './bookingDraftMerge.js';

const snap = { v: 1, lines: [] };
const server = (id, at, extra = {}) => ({
  id,
  title: `T ${id}`,
  updated_at: new Date(at).toISOString(),
  data: { snapshot: snap },
  user_id: 'u2',
  user_name: 'Floor 2',
  ...extra,
});

test('brings in drafts made on another computer with who made them', () => {
  const { rows, toPush } = mergeServerDrafts([], [server('a', 1000)], { shopId: 's1' });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].userName, 'Floor 2');
  assert.equal(rows[0].createdBy, 'u2');
  assert.equal(rows[0].dirty, false);
  assert.deepEqual(toPush, []);
});

test('keeps unsaved local edits and queues them for upload', () => {
  const local = [{ id: 'a', title: 'mine', updatedAt: 5000, snapshot: snap, dirty: true, syncedAt: 1000 }];
  const { rows, toPush } = mergeServerDrafts(local, [server('a', 2000)]);
  assert.equal(rows[0].title, 'mine');
  assert.deepEqual(toPush, ['a']);
});

test('newer server copy replaces a clean local copy', () => {
  const local = [{ id: 'a', title: 'old', updatedAt: 1000, snapshot: snap, dirty: false, syncedAt: 1000 }];
  const { rows } = mergeServerDrafts(local, [server('a', 3000)]);
  assert.equal(rows[0].title, 'T a');
});

test('drops drafts deleted or booked elsewhere, uploads never-synced ones', () => {
  const local = [
    { id: 'gone', updatedAt: 1, snapshot: snap, dirty: false, syncedAt: 1 },
    { id: 'old-device', updatedAt: 1, snapshot: snap },
  ];
  const { rows, toPush } = mergeServerDrafts(local, []);
  assert.deepEqual(rows.map((r) => r.id), ['old-device']);
  assert.deepEqual(toPush, ['old-device']);
});

test('a delete waiting to sync is not brought back', () => {
  const { rows } = mergeServerDrafts([], [server('a', 1000)], { pendingDeletes: ['a'] });
  assert.equal(rows.length, 0);
});
