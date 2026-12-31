import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rememberCustomerEdit, takeCustomerEdit } from './customerEditReturn.js';

test('the edited customer is handed back once, to the same customer only', () => {
  rememberCustomerEdit({ id: 'c1', name: 'SARADIYA' });
  assert.equal(takeCustomerEdit(''), null, 'a booking still loading does not use it up');
  assert.equal(takeCustomerEdit('c1').name, 'SARADIYA');
  assert.equal(takeCustomerEdit('c1'), null);

  rememberCustomerEdit({ id: 'c1', name: 'SARADIYA' });
  assert.equal(takeCustomerEdit('c2'), null);
  assert.equal(takeCustomerEdit('c1'), null);
});
