import assert from 'node:assert/strict';
import { test } from 'node:test';
import { engagementRate } from '../src/services/metrics.js';

test('calculates engagement rate from likes, comments, and views', () => {
  assert.equal(engagementRate({ likes: 300, comments: 50, views: 10000 }), 3.5);
});

test('returns zero engagement when views are missing', () => {
  assert.equal(engagementRate({ likes: 300, comments: 50, views: 0 }), 0);
});
