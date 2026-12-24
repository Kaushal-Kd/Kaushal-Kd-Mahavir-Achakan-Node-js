import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatDateTimeDisplay, joinDateTimeLocal, splitDateTimeLocal } from './dateTimeParts.js';

test('12-hour parts round-trip the datetime-local value', () => {
  for (const v of ['2026-11-23T19:52', '2026-11-23T00:05', '2026-11-23T12:00', '2026-11-23T09:30']) {
    assert.equal(joinDateTimeLocal(splitDateTimeLocal(v)), v);
  }
  assert.deepEqual(splitDateTimeLocal('2026-11-23T19:52'), {
    date: '2026-11-23',
    hour: '7',
    minute: '52',
    period: 'PM',
  });
  assert.equal(joinDateTimeLocal({ date: '2026-11-23', hour: '12', minute: '00', period: 'AM' }), '2026-11-23T00:00');
});

test('the field text shows date and AM/PM time together', () => {
  assert.equal(formatDateTimeDisplay('2026-12-24T22:05'), '24-12-2026 10:05 PM');
  assert.equal(formatDateTimeDisplay('2026-12-24T00:30'), '24-12-2026 12:30 AM');
  assert.equal(formatDateTimeDisplay(''), '');
});
