import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveLedgerDateTime } from './accountLedgerService.js';

test('ledger keeps created time when entry date is the same India day', () => {
  assert.equal(
    resolveLedgerDateTime(new Date('2026-11-20T08:00:00Z'), new Date('2026-11-20T00:00:00Z')),
    '2026-11-20T08:00:00.000Z'
  );
});

test('ledger moves an entry whose date was edited to the new day', () => {
  assert.equal(
    resolveLedgerDateTime(new Date('2026-11-20T08:00:00Z'), new Date('2026-11-15T00:00:00Z')),
    '2026-11-15T08:00:00.000Z'
  );
  assert.equal(resolveLedgerDateTime(null, '2026-11-15'), '2026-11-15');
});
