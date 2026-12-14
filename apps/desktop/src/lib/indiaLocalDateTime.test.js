import assert from 'node:assert/strict';
import { test } from 'node:test';

import { indiaLocalToIso, instantToIndiaLocal } from './indiaLocalDateTime.js';

test('India local date-time round-trips through an ISO instant', () => {
  assert.equal(indiaLocalToIso('2026-12-14T10:30'), '2026-12-14T05:00:00.000Z');
  assert.equal(instantToIndiaLocal('2026-12-14T05:00:00.000Z'), '2026-12-14T10:30');
  assert.equal(indiaLocalToIso(''), null);
  assert.equal(indiaLocalToIso('bad'), null);
});
