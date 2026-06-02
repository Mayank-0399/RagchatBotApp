import assert from 'node:assert/strict';
import { test } from 'node:test';
import { embedText } from '../src/services/localEmbeddings.js';

test('local embeddings are deterministic and normalized', () => {
  const a = embedText('creator hook retention', 64);
  const b = embedText('creator hook retention', 64);
  const magnitude = Math.sqrt(a.reduce((sum, value) => sum + value * value, 0));

  assert.deepEqual(a, b);
  assert.equal(a.length, 64);
  assert.ok(Math.abs(magnitude - 1) < 0.000001);
});

test('different text changes the local embedding', () => {
  const a = embedText('first idea', 32);
  const b = embedText('totally different topic', 32);

  assert.notDeepEqual(a, b);
});
