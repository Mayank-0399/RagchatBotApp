export function firstFiveSecondHook({ transcript = '', transcriptSegments = [] }) {
  const timed = transcriptSegments
    .filter((segment) => Number(segment.startMs || 0) < 5000)
    .map((segment) => segment.text)
    .join(' ')
    .trim();

  if (timed) return timed;

  const compact = transcript.replace(/\s+/g, ' ').trim();
  if (!compact) return '';

  const words = compact.split(' ');
  return words.slice(0, 42).join(' ');
}

export function describeHook(video) {
  const hook = video.hookText || firstFiveSecondHook(video);
  if (!hook) return `Video ${video.videoId}: no hook text available`;
  return `Video ${video.videoId} hook: "${hook}"`;
}
