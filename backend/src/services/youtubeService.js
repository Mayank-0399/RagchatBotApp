import axios from 'axios';
import { YoutubeTranscript } from 'youtube-transcript';
import { env, requireEnv } from '../config/env.js';
import { engagementRate } from './metrics.js';

function getYouTubeId(url) {
  const parsed = new URL(url);
  if (parsed.hostname.includes('youtu.be')) return parsed.pathname.slice(1);
  if (parsed.searchParams.get('v')) return parsed.searchParams.get('v');
  const shortsMatch = parsed.pathname.match(/\/shorts\/([^/?]+)/);
  return shortsMatch?.[1] || '';
}

function parseIsoDuration(value = 'PT0S') {
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const [, h = 0, m = 0, s = 0] = match.map(Number);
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
      return { transcript, transcriptSource: 'youtube-captions', ingestionWarnings: warnings };
    }
    warnings.push('YouTube captions returned no text.');
  } catch (error) {
    warnings.push(`YouTube captions unavailable: ${error.message}`);
  }

  const fallbackText = [snippet.title, description].filter(Boolean).join('\n\n').trim();
  return {
    transcript: fallbackText,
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

  const videoRes = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
    params: {
      key: env.YOUTUBE_API_KEY,
      id: externalId,
      part: 'snippet,statistics,contentDetails'
    }
  });

  const item = videoRes.data.items?.[0];
  if (!item) throw new Error('YouTube video not found');

  const channelId = item.snippet.channelId;
  const channelRes = await axios.get('https://www.googleapis.com/youtube/v3/channels', {
    params: {
      key: env.YOUTUBE_API_KEY,
      id: channelId,
      part: 'statistics'
    }
  });

  const views = Number(item.statistics.viewCount || 0);
  const likes = Number(item.statistics.likeCount || 0);
  const comments = Number(item.statistics.commentCount || 0);
  const description = item.snippet.description || '';
  const transcriptResult = await getTranscriptWithFallback(externalId, item.snippet);

  return {
    platform: 'youtube',
    url,
    externalId,
    title: item.snippet.title,
    creator: item.snippet.channelTitle,
    followerCount: Number(channelRes.data.items?.[0]?.statistics?.subscriberCount || 0),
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
