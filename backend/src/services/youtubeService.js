import axios from 'axios';
import { YoutubeTranscript } from 'youtube-transcript';
import { env, requireEnv } from '../config/env.js';
import { engagementRate } from './metrics.js';
import { providerError } from '../utils/providerErrors.js';
import { safeNumber } from '../utils/numbers.js';

export function getYouTubeId(url) {
  const parsed = new URL(url);
  if (parsed.hostname.includes('youtu.be')) return parsed.pathname.slice(1);
  if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
  const shortsMatch = parsed.pathname.match(/\/shorts\/([^/?]+)/);
  return shortsMatch?.[1] || '';
}

function parseIsoDuration(value = 'PT0S') {
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const h = safeNumber(match[1]);
  const m = safeNumber(match[2]);
  const s = safeNumber(match[3]);
  return h * 3600 + m * 60 + s;
}

function hashtagsFrom(text = '') {
  return [...new Set((text.match(/#[\w]+/g) || []).map((tag) => tag.toLowerCase()))];
}

async function getTranscriptWithFallback(externalId, snippet) {
  const warnings = [];
  const description = snippet.description || '';

  try {
    const transcriptItems = await YoutubeTranscript.fetchTranscript(externalId);
    const transcript = transcriptItems.map((line) => line.text).join(' ').trim();
    if (transcript) {
      const transcriptSegments = transcriptItems.map((line) => ({
        text: line.text,
        startMs: safeNumber(line.offset),
        durationMs: safeNumber(line.duration)
      }));
      return { transcript, transcriptSegments, transcriptSource: 'youtube-captions', ingestionWarnings: warnings };
    }
    warnings.push('YouTube captions returned no text.');
  } catch (error) {
    warnings.push(`YouTube captions unavailable: ${error.message}`);
  }

  const fallbackText = [snippet.title, description].filter(Boolean).join('\n\n').trim();
  return {
    transcript: fallbackText,
    transcriptSegments: [],
    transcriptSource: fallbackText ? 'youtube-title-description' : 'missing',
    ingestionWarnings: fallbackText
      ? warnings
      : [...warnings, 'No transcript fallback text was available from title or description.']
  };
}

export async function fetchYouTubeVideo(url) {
  requireEnv('YOUTUBE_API_KEY', env.YOUTUBE_API_KEY);

  const externalId = getYouTubeId(url);
  if (!externalId) throw new Error('Could not parse YouTube video id');

  let videoRes;
  try {
    videoRes = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: {
        key: env.YOUTUBE_API_KEY,
        id: externalId,
        part: 'snippet,statistics,contentDetails'
      }
    });
  } catch (error) {
    throw providerError('YouTube metadata request', error);
  }

  const item = videoRes.data.items?.[0];
  if (!item) throw new Error('YouTube video not found');

  const channelId = item.snippet.channelId;
  let channelRes;
  try {
    channelRes = await axios.get('https://www.googleapis.com/youtube/v3/channels', {
      params: {
        key: env.YOUTUBE_API_KEY,
        id: channelId,
        part: 'statistics'
      }
    });
  } catch (error) {
    throw providerError('YouTube channel request', error);
  }

  const views = safeNumber(item.statistics.viewCount);
  const likes = safeNumber(item.statistics.likeCount);
  const comments = safeNumber(item.statistics.commentCount);
  const description = item.snippet.description || '';
  const transcriptResult = await getTranscriptWithFallback(externalId, item.snippet);

  return {
    platform: 'youtube',
    url,
    externalId,
    title: item.snippet.title,
    creator: item.snippet.channelTitle,
    followerCount: safeNumber(channelRes.data.items?.[0]?.statistics?.subscriberCount),
    hashtags: hashtagsFrom(`${item.snippet.title} ${description}`),
    uploadDate: item.snippet.publishedAt,
    durationSeconds: parseIsoDuration(item.contentDetails.duration),
    metrics: {
      views,
      likes,
      comments,
      engagementRate: engagementRate({ likes, comments, views })
    },
    ...transcriptResult
  };
}
