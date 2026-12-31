import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ACTIONS,
  MENU_PERMISSION_TARGETS,
  canSeeCashbookGroupSummary,
  canSeeFinanceTotals,
  hasPermission,
  withRoleSensitiveLimits,
  incomeExpenseReportSides,
  permissionActionsForScreen,
  permissionScreenGroups,
} from './permissions.js';

test('screen groups follow the sidebar and cover every menu key once', () => {
  const groups = permissionScreenGroups();
  assert.equal(groups[0].group, 'Dashboard');
  const keys = groups.flatMap((g) => g.screens.map((s) => s.key));
  assert.equal(keys.length, MENU_PERMISSION_TARGETS.length);
  assert.equal(new Set(keys).size, keys.length);
  const finance = groups.find((g) => g.group === 'Finance Report');
  assert.ok(finance.screens.some((s) => s.label === 'Daily Cashbook'));
});

test('screens only expose actions that make sense for them', () => {
  assert.deepEqual(permissionActionsForScreen('menu.dashboard'), [ACTIONS.VIEW]);
  assert.deepEqual(permissionActionsForScreen('menu.daily_cashbook'), [
    ACTIONS.VIEW,
    ACTIONS.EXPORT,
    ACTIONS.PRINT,
  ]);
  assert.ok(permissionActionsForScreen('menu.bookings').includes(ACTIONS.DELETE));
});

test('sensitive data is allowed until explicitly turned off', () => {
  const user = (permissions) => ({ role: 'salesman', permissions });
  assert.equal(hasPermission(user({}), 'sensitive.purchase_price', ACTIONS.VIEW), true);
  assert.equal(
    hasPermission(user({ 'sensitive.purchase_price': { view: false } }), 'sensitive.purchase_price', ACTIONS.VIEW),
    false
  );
  assert.equal(hasPermission({ role: 'shop_admin' }, 'sensitive.purchase_price', ACTIONS.VIEW), true);
});

test('a screen key falls back to its module when not configured', () => {
  const u = { role: 'salesman', permissions: { reports: { view: true } } };
  assert.equal(hasPermission(u, 'menu.trial_balance', ACTIONS.VIEW), true);
  const blocked = { role: 'salesman', permissions: { reports: { view: true }, 'menu.trial_balance': { view: false } } };
  assert.equal(hasPermission(blocked, 'menu.trial_balance', ACTIONS.VIEW), false);
});

test('income & expense report sides are granted separately', () => {
  const incomeOnly = {
    role: 'manager',
    permissions: { 'menu.income_report': { view: true }, 'menu.expense_report': { view: false } },
  };
  assert.deepEqual(incomeExpenseReportSides(incomeOnly), { income: true, expense: false });
  assert.equal(hasPermission(incomeOnly, 'menu.income_expense', ACTIONS.VIEW), true);

  const neither = {
    role: 'manager',
    permissions: { 'menu.income_report': { view: false }, 'menu.expense_report': {} },
  };
  assert.equal(hasPermission(neither, 'menu.income_expense', ACTIONS.VIEW), false);
});

test('permissions saved with the old combined key grant both report sides', () => {
  const legacy = {
    role: 'accountant',
    permissions: { 'menu.income_expense': { view: true, export: true } },
  };
  assert.deepEqual(incomeExpenseReportSides(legacy), { income: true, expense: true });
  assert.deepEqual(incomeExpenseReportSides(legacy, ACTIONS.EXPORT), { income: true, expense: true });
  assert.deepEqual(incomeExpenseReportSides(legacy, ACTIONS.PRINT), { income: false, expense: false });
});

test('only shop admins see finance report totals', () => {
  assert.equal(canSeeFinanceTotals({ role: 'shop_admin' }), true);
  assert.equal(canSeeFinanceTotals({ role: 'super_admin' }), true);
  for (const role of ['manager', 'salesman', 'accountant', 'viewer']) {
    assert.equal(canSeeFinanceTotals({ role }), false, role);
  }
  assert.equal(canSeeFinanceTotals(null), false);
});

test('managers see finance totals only when the permission is ticked', () => {
  const manager = (perms) => ({ role: 'manager', permissions: perms });
  assert.equal(canSeeFinanceTotals(manager({})), false);
  assert.equal(canSeeFinanceTotals(manager({ booking: { view: true } })), false);
  assert.equal(canSeeFinanceTotals(manager({ 'sensitive.finance_totals': { view: true } })), true);
  assert.equal(
    canSeeFinanceTotals(manager(JSON.stringify({ 'sensitive.finance_totals': { view: false } }))),
    false
  );
  assert.equal(hasPermission(manager({}), 'sensitive.dashboard_earning', ACTIONS.VIEW), true);
});

test('a user with older saved permissions cannot see what the role hides', () => {
  const EARNING = 'sensitive.dashboard_earning';
  const TOTALS = 'sensitive.finance_totals';
  const role = { [EARNING]: { view: false }, [TOTALS]: { view: true } };
  const see = (own, key) =>
    hasPermission({ role: 'manager', permissions: withRoleSensitiveLimits(own, role) }, key, ACTIONS.VIEW);

  assert.equal(see({ booking: { view: true } }, EARNING), false);
  assert.equal(see({ booking: { view: true } }, 'booking'), true);
  assert.equal(see({ [EARNING]: { view: true } }, EARNING), true, "the user's own tick wins");
  assert.equal(see({ booking: { view: true } }, TOTALS), false, 'the role never adds access here');
  assert.equal(withRoleSensitiveLimits(null, role), null);
});

test('booking summary stays with admins until it is ticked', () => {
  const can = (role, permissions) => hasPermission({ role, permissions }, 'menu.booking_summary', ACTIONS.VIEW);
  assert.equal(can('shop_admin', {}), true);
  assert.equal(can('manager', { reports: { view: true } }), false);
  assert.equal(can('manager', { reports: { view: true }, 'menu.booking_summary': { view: true } }), true);
  assert.equal(
    hasPermission({ role: 'manager', permissions: { reports: { view: true } } }, 'menu.pending_bills', ACTIONS.VIEW),
    true
  );
});

test('the cashbook group summary can be ticked without the other finance totals', () => {
  const manager = (permissions) => ({ role: 'manager', permissions });
  const only = manager({ 'sensitive.cashbook_group_summary': { view: true } });
  assert.equal(canSeeCashbookGroupSummary(only), true);
  assert.equal(canSeeFinanceTotals(only), false);
  assert.equal(canSeeCashbookGroupSummary(manager({ 'sensitive.finance_totals': { view: true } })), true);
  assert.equal(canSeeCashbookGroupSummary(manager({ reports: { view: true } })), false);
  assert.equal(canSeeCashbookGroupSummary({ role: 'shop_admin' }), true);
});
