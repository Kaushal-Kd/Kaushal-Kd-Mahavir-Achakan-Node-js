import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bookingSaveFailureNotice } from './saveFailureNotice.js';
import { queuedEditProducts, unsavedChangesSummary } from './unsavedChanges.js';

const edit = (extra) => ({ entity: 'order_edit', orderNumber: 'M-0044', status: 'pending', ...extra });

test('a rejected change names the booking and the reason until it is dealt with', () => {
  const summary = unsavedChangesSummary({
    online: true,
    entries: [edit({ status: 'failed', error: 'Product not available' }), edit()],
  });
  assert.equal(summary.failed, true);
  assert.equal(summary.title, 'Not saved: Booking edit M-0044.');
  assert.equal(summary.detail, 'Product not available (1 more waiting)');
});

test('a save in progress is not reported, one that could not reach the server is', () => {
  assert.equal(unsavedChangesSummary({ online: true, entries: [edit({ retryCount: 0 })] }), null);
  assert.equal(unsavedChangesSummary({ online: true, entries: [] }), null);
  assert.equal(unsavedChangesSummary({ online: true, entries: [edit({ retryCount: 1 })] }).failed, false);
});

test('an unsaved edit lists its products', () => {
  const items = [{ name_snapshot: 'SHERWANI S-1' }, { item_type: 'accessory', name_snapshot: 'SAFA' }];
  assert.deepEqual(queuedEditProducts(edit({ payload: { items } })), ['SHERWANI S-1']);
  assert.deepEqual(queuedEditProducts({ entity: 'return_settlement', payload: { items } }), []);
});

test('a failed save explains the reason, and a lost reply warns about saving twice', () => {
  const refused = { response: { status: 400, data: { error: { message: 'S-1 is not available' } } } };
  const notice = bookingSaveFailureNotice(refused, { isEditMode: true });
  assert.equal(notice.message, 'S-1 is not available');
  assert.equal(notice.title, 'Booking changes not saved');

  const lost = bookingSaveFailureNotice({ request: {}, code: 'ERR_NETWORK' }, { isEditMode: false });
  assert.ok(lost.steps.some((step) => /already there, do not save it again/.test(step)));
});
