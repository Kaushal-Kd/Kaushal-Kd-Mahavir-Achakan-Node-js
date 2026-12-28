import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalizeMatrix } from './service.js';

test('sensitive keys a role never set keep their own default', () => {
  const matrix = normalizeMatrix({ booking: { view: true } });
  assert.equal(matrix['sensitive.finance_totals'].view, false);
  assert.equal(matrix['sensitive.dashboard_earning'].view, true);
});

test('saved sensitive choices are kept', () => {
  const matrix = normalizeMatrix({
    'sensitive.finance_totals': { view: true },
    'sensitive.dashboard_earning': { view: false },
  });
  assert.equal(matrix['sensitive.finance_totals'].view, true);
  assert.equal(matrix['sensitive.dashboard_earning'].view, false);
});

test('booking summary is not opened by the Reports module', () => {
  const matrix = normalizeMatrix({ reports: { view: true } });
  assert.equal(matrix['menu.booking_summary'].view, false);
  assert.equal(matrix['menu.pending_bills'].view, true);
});
