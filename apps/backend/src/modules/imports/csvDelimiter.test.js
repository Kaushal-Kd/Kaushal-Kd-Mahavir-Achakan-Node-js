import assert from 'node:assert/strict';
import { test } from 'node:test';

import { detectCsvDelimiter, parseCsvLine } from './service.js';

const HEADER = ['code', 'name', 'type', 'category_name', 'qty', 'price_rent'];

test('tab separated export (Excel "Text (Tab delimited)") is split into columns', () => {
  const header = HEADER.join('\t');
  const delim = detectCsvDelimiter(header);
  assert.equal(delim, '\t');
  assert.deepEqual(parseCsvLine(header, delim), HEADER);
  assert.deepEqual(
    parseCsvLine('A-0109\tANGRAKHU A-0109[38]\trent\tACHAKAN-ANGARAKHA\t1\t11000', delim),
    ['A-0109', 'ANGRAKHU A-0109[38]', 'rent', 'ACHAKAN-ANGARAKHA', '1', '11000']
  );
});

test('comma and semicolon files still parse, quotes respected', () => {
  assert.equal(detectCsvDelimiter(HEADER.join(',')), ',');
  assert.equal(detectCsvDelimiter(HEADER.join(';')), ';');
  assert.deepEqual(parseCsvLine('S-1,"SHERWANI, RED",rent', ','), ['S-1', 'SHERWANI, RED', 'rent']);
});
