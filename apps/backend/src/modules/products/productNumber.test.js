import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findSameProductNumber } from './service.js';

const shop = [{ code: 'AAN-0221[38]' }, { code: 'S-48[38]' }, { code: 'SAMPLE' }];
const clash = (code) => findSameProductNumber(shop, code)?.code || null;

test('the same number is refused in another size, with or without zeros', () => {
  assert.equal(clash('AAN-0221[50]'), 'AAN-0221[38]');
  assert.equal(clash('AAN-221'), 'AAN-0221[38]');
  assert.equal(clash('S-0048[36]'), 'S-48[38]');
});

test('another number or another prefix is allowed', () => {
  assert.equal(clash('AAN-0222[38]'), null);
  assert.equal(clash('AN-0221[38]'), null);
  assert.equal(clash('S-480[38]'), null);
  assert.equal(clash('SAMPLE'), null, 'codes without a number are not compared');
  assert.equal(clash(''), null);
});
