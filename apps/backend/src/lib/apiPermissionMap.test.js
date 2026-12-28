import assert from 'node:assert/strict';
import test from 'node:test';

import { ACTIONS, MODULES } from '@wrs/shared';

import {
  isCoveredByBillingPermission,
  resolveApiAction,
  resolveApiModule,
} from './apiPermissionMap.js';

test('delivery settlement requires booking edit permission', () => {
  assert.equal(
    resolveApiAction(
      '/api/orders/20c68b5f-e5de-44a7-9ca3-a8b31feee0a0/delivery-settlement',
      'POST'
    ),
    ACTIONS.EDIT
  );
});

test('return settlement requires booking edit permission', () => {
  assert.equal(
    resolveApiAction('/api/orders/20c68b5f-e5de-44a7-9ca3-a8b31feee0a0/return-settlement', 'POST'),
    ACTIONS.EDIT
  );
});

test('ordinary POST routes continue to require create permission', () => {
  assert.equal(resolveApiAction('/api/orders', 'POST'), ACTIONS.CREATE);
});

test('checklist command requires Booking Edit, not Create', () => {
  const path = '/api/orders/order-123/checklist-command';
  assert.equal(resolveApiModule(path), MODULES.BOOKING);
  assert.equal(resolveApiAction(path, 'POST'), ACTIONS.EDIT);
});

test('GST conversion requires reports approval permission', () => {
  const path = '/api/gst/order-123/convert-to-kaccha';
  assert.equal(resolveApiModule(path), MODULES.REPORTS);
  assert.equal(resolveApiAction(path, 'POST'), ACTIONS.APPROVE);
});

test('WhatsApp bill messages require booking print permission', () => {
  const path = '/api/whatsapp/messages/send';
  assert.equal(resolveApiModule(path), MODULES.BOOKING);
  assert.equal(resolveApiAction(path, 'POST'), ACTIONS.PRINT);
});

test('finance report APIs are checked per sidebar screen', () => {
  assert.equal(resolveApiModule('/api/reports/daily-cashbook'), 'menu.daily_cashbook');
  assert.equal(resolveApiModule('/api/reports/daily-cashbook/lines'), 'menu.daily_cashbook');
  assert.equal(resolveApiModule('/api/reports/trial-balance'), 'menu.trial_balance');
  assert.equal(resolveApiModule('/api/reports/sales'), 'reports');
});

test('a sales-only user can read the lookups the bill form needs, and nothing more', () => {
  const user = { role: 'salesman', permissions: { sales: { view: true, create: true } } };
  for (const path of [
    '/api/products',
    '/api/products/sell-availability',
    '/api/accessories',
    '/api/customers/search',
    '/api/payment-accounts',
    '/api/configurations/app-settings',
    '/api/bill-templates',
  ]) {
    assert.equal(isCoveredByBillingPermission(user, path, 'GET'), true, path);
  }
  assert.equal(
    isCoveredByBillingPermission(user, '/api/customers/quick-availability', 'POST'),
    true
  );
  for (const [path, method] of [
    ['/api/users', 'GET'],
    ['/api/roles', 'GET'],
    ['/api/configurations/bill-numbering', 'GET'],
    ['/api/products', 'POST'],
    ['/api/products/p1', 'DELETE'],
    ['/api/customers', 'POST'],
    ['/api/payments', 'POST'],
    ['/api/credit-notes/balance-by-phones', 'GET'],
  ]) {
    assert.equal(isCoveredByBillingPermission(user, path, method), false, `${method} ${path}`);
  }
});

test('booking edit can record a payment; a user with no billing permission gets no lookups', () => {
  const booking = { role: 'salesman', permissions: { booking: { view: true, edit: true } } };
  assert.equal(isCoveredByBillingPermission(booking, '/api/payments', 'POST'), true);
  assert.equal(isCoveredByBillingPermission(booking, '/api/payments/p1', 'DELETE'), false);
  const none = { role: 'salesman', permissions: { laundry: { view: true } } };
  assert.equal(isCoveredByBillingPermission(none, '/api/products', 'GET'), false);
});

test('staff who can edit bookings can attach a photo without Products access', () => {
  const can = (permissions, path, method) =>
    isCoveredByBillingPermission({ role: 'salesman', permissions }, path, method);
  const upload = '/api/uploads/signed-url';
  assert.equal(can({ booking: { edit: true } }, upload, 'POST'), true);
  assert.equal(can({ booking: { create: true } }, upload, 'POST'), true);
  assert.equal(can({ expenses: { create: true } }, upload, 'POST'), true);
  assert.equal(can({ booking: { view: true } }, upload, 'POST'), false, 'view only');
  assert.equal(can({ reports: { create: true } }, upload, 'POST'), false);
  assert.equal(can({ booking: { edit: true } }, '/api/uploads', 'DELETE'), false);
  assert.equal(can({ booking: { edit: true } }, '/api/products', 'POST'), false);
});
