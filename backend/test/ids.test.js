import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stableUuid } from '../src/utils/ids.js';

test('stableUuid returns a deterministic UUID-shaped id for vector points', () => {
  const id = stableUuid('run', 'A', '0');

  assert.equal(id, stableUuid('run', 'A', '0'));
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
