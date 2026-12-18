import { test } from 'node:test';
import assert from 'node:assert/strict';

import { bookingDraftPreviewSnapshot } from './bookingDraftPreview.js';

test('booking draft preview keeps customer and item names but drops accessory options', () => {
  const snapshot = {
    v: 1,
    billBookNo: '0565',
    customer: { id: 'c1', name: 'VAGHELA', phone1: '9000000000' },
    lines: [
      {
        line_id: 'l1',
        product_id: 'p1',
        name_snapshot: 'ACHAKAN H-23',
        accessories: Array.from({ length: 100 }, (_, i) => ({ accessory_id: `a${i}` })),
      },
    ],
  };
  const preview = bookingDraftPreviewSnapshot(snapshot);
  assert.equal(preview.billBookNo, '0565');
  assert.deepEqual(preview.customer, snapshot.customer);
  assert.deepEqual(preview.lines, [{ line_id: 'l1', product_id: 'p1', name_snapshot: 'ACHAKAN H-23' }]);
  assert.equal(snapshot.lines[0].accessories.length, 100);
  assert.equal(bookingDraftPreviewSnapshot(null), null);
});
