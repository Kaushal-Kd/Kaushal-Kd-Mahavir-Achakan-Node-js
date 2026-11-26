import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildBillBookRegisterPdf, groupBillBookNumbers } from './billBookRegister.js';

const rows = [
  { bill_book_no: '2814', pickup_date: '2026-11-28', booking_date: '2026-11-01', delivery_time: '6:00 PM' },
  { bill_book_no: '105', pickup_date: '2026-11-27', booking_date: '2026-11-02', delivery_time: '3:30 PM' },
  { bill_book_no: '2776', pickup_date: '2026-11-28', booking_date: '2026-11-01', delivery_time: '10:00 AM' },
  { bill_book_no: '155', pickup_date: '2026-11-27', booking_date: '2026-11-01', delivery_time: '11:00 AM' },
];

test('groups by delivery date with numbers in ascending numeric order', () => {
  const groups = groupBillBookNumbers(rows, { groupBy: 'pickup_date', order: 'number' });
  assert.deepEqual(
    groups.map((g) => [g.key, g.numbers]),
    [
      ['2026-11-27', ['105', '155']],
      ['2026-11-28', ['2776', '2814']],
    ]
  );
});

test('delivery order follows the delivery time within a day', () => {
  const groups = groupBillBookNumbers(rows, { groupBy: 'pickup_date', order: 'delivery' });
  assert.deepEqual(groups[0].numbers, ['155', '105']);
  assert.deepEqual(groups[1].numbers, ['2776', '2814']);
});

test('no grouping gives one ascending list and the PDF builds', () => {
  const groups = groupBillBookNumbers(rows, { groupBy: 'none' });
  assert.deepEqual(groups[0].numbers, ['105', '155', '2776', '2814']);
  const doc = buildBillBookRegisterPdf(groups, { title: 'Bill book numbers' });
  assert.equal(doc.getNumberOfPages(), 1);
});
