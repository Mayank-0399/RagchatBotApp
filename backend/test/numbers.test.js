import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeNumber } from '../src/utils/numbers.js';

test('safeNumber keeps numeric values and replaces bad values', () => {
  assert.equal(safeNumber('42'), 42);
  assert.equal(safeNumber(undefined), 0);
  assert.equal(safeNumber('not-a-number'), 0);
});
