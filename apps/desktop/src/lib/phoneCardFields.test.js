import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isBlankCell, phoneCardParts } from './phoneCardFields.js';

const keys = (list) => list.map((c) => c.key);
const cols = (...names) => names.map((key) => ({ key }));

test('a product line is titled by its product and keeps the customer as a detail', () => {
  const parts = phoneCardParts(
    cols(
      'select',
      'collect_status',
      'main_image',
      'product_code',
      'product_name',
      'order_number',
      'customer_name',
      'qty',
      'actions'
    )
  );
  assert.equal(parts.title.key, 'product_name');
  assert.equal(parts.image.key, 'main_image');
  assert.deepEqual(keys(parts.statuses), ['collect_status']);
  assert.deepEqual(keys(parts.subtitles), ['product_code', 'order_number']);
  assert.deepEqual(keys(parts.details), ['customer_name', 'qty']);
});

test('a booking is titled by its customer, and no ticked column is ever lost', () => {
  const names = [
    'status',
    'order_number',
    'bill_book_no',
    'pickup_name',
    'balance',
    'pickup_date',
    'made_up',
  ];
  const parts = phoneCardParts(cols(...names));
  assert.equal(parts.title.key, 'pickup_name');
  const shown = [
    parts.title,
    parts.image,
    ...parts.statuses,
    ...parts.subtitles,
    ...parts.details,
  ].filter(Boolean);
  assert.deepEqual(keys(shown).sort(), [...names].sort());
});

test('dashes and empty wrappers are left out, zero and components are kept', () => {
  const el = (children) => ({ type: 'span', props: { children } });
  for (const blank of [null, '', '—', el('—'), el(el('—'))]) assert.equal(isBlankCell(blank), true);
  for (const real of [0, '₹0', el('M-1'), { type: () => null, props: {} }])
    assert.equal(isBlankCell(real), false);
});
