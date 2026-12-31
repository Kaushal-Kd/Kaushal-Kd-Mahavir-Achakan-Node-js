import assert from 'node:assert/strict';
import { test } from 'node:test';

import { listAllPages } from './listAllPages.js';

test('every page is fetched and joined in order', async () => {
  const seen = [];
  const fetchPage = async (params) => {
    seen.push(params.page);
    return { data: [`row${params.page}`], meta: { total_pages: 3, total: 1200 } };
  };
  const res = await listAllPages(fetchPage, { search: 'safa' });
  assert.deepEqual(res.data, ['row1', 'row2', 'row3']);
  assert.equal(res.meta.total, 1200);
  assert.deepEqual(seen, [1, 2, 3]);
});

test('one page needs one request', async () => {
  let calls = 0;
  await listAllPages(async (params) => {
    calls += 1;
    assert.equal(params.per_page, 500);
    return { data: [], meta: { total_pages: 0 } };
  });
  assert.equal(calls, 1);
});
