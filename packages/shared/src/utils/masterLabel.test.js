import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanMasterLabel, masterLabelKey } from './masterLabel.js';

test('labels that look the same share one key', () => {
  const key = masterLabelKey('INDOWESTERN-SHERWANI');
  assert.equal(masterLabelKey('indowestern-sherwani '), key);
  assert.equal(masterLabelKey('INDOWESTERN–SHERWANI'), key);
  assert.equal(masterLabelKey('INDOWESTERN​-SHERWANI'), key);
  assert.equal(masterLabelKey('INDOWESTERN - SHERWANI'), key);
  assert.equal(masterLabelKey('﻿INDOWESTERN-SHERWANI '), key);
  assert.notEqual(masterLabelKey('INDOWESTERN SHERWANI'), key);
});

test('clean keeps the visible text but removes junk characters', () => {
  assert.equal(cleanMasterLabel('  MALA  SET​ '), 'MALA SET');
});
