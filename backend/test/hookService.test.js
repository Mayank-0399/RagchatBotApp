import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstFiveSecondHook } from '../src/services/hookService.js';

test('uses timed transcript segments inside the first five seconds', () => {
  const hook = firstFiveSecondHook({
    transcript: 'fallback text should not win',
    transcriptSegments: [
      { text: 'Stop scrolling', startMs: 0, durationMs: 1200 },
      { text: 'this is the mistake', startMs: 3300, durationMs: 1400 },
      { text: 'later section', startMs: 6500, durationMs: 1200 }
    ]
  });

  assert.equal(hook, 'Stop scrolling this is the mistake');
});

test('falls back to the opening words when timestamps are unavailable', () => {
  const hook = firstFiveSecondHook({
    transcript: 'Here is the first sentence of the video and then the rest keeps going for a while.'
  });

  assert.ok(hook.startsWith('Here is the first sentence'));
});
