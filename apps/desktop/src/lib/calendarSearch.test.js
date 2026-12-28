import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarEventsInOrder, filterCalendarEvents } from './calendarSearch.js';

const events = {
  '2026-12-20': [{ id: 'b', order_number: 'K-0871', bill_book_no: '0567', customer_address: 'Vatavacha' }],
  '2026-12-05': [
    { id: 'a', order_number: 'K-1203', bill_book_no: '1070', customer_address: 'MODHVANA' },
    { id: 'c', order_number: 'K-1204', bill_book_no: null, customer_name: 'DEMO' },
  ],
};
const ids = (term) => calendarEventsInOrder(filterCalendarEvents(events, term)).map((e) => e.id);

test('finds events by bill no., bill book no., address and name', () => {
  assert.deepEqual(ids('k-0871'), ['b']);
  assert.deepEqual(ids('1070'), ['a']);
  assert.deepEqual(ids(' vatav '), ['b']);
  assert.deepEqual(ids('demo'), ['c']);
  assert.deepEqual(ids('nothing'), []);
});

test('an empty search keeps the whole month, in date order', () => {
  assert.equal(filterCalendarEvents(events, '  '), events);
  assert.deepEqual(ids(''), ['a', 'c', 'b']);
});
