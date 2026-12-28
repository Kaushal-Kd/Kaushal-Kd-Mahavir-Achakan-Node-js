import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bookingSummaryParams, financialYearOptions, monthOptions } from './bookingSummaryPeriod.js';

test('the financial year runs April to March', () => {
  assert.equal(financialYearOptions('2026-12-28')[0].value, '2026');
  assert.equal(financialYearOptions('2027-03-31')[0].value, '2026');
  assert.equal(financialYearOptions('2027-04-01')[0].label, '2027-28 (Apr to Mar)');
  assert.deepEqual(bookingSummaryParams({ view: 'year', year: '2026' }), {
    from: '2026-04-01',
    to: '2027-03-31',
    group: 'month',
  });
});

test('a month covers all its days', () => {
  assert.equal(bookingSummaryParams({ view: 'month', month: '2028-02' }).to, '2028-02-29');
  assert.deepEqual(monthOptions('2027-01-05', 2).map((m) => m.value), ['2027-01', '2026-12']);
});

test('chosen dates group by day, long ranges by month, and need a valid order', () => {
  const range = (from, to) => bookingSummaryParams({ view: 'date', from, to });
  assert.equal(range('2026-12-01', '2026-12-28').group, 'day');
  assert.equal(range('2026-04-01', '2026-12-28').group, 'month');
  assert.equal(range('2026-12-28', '2026-12-01'), null);
  assert.equal(range('', '2026-12-01'), null);
});
