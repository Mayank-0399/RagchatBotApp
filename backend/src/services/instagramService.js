import axios from 'axios';
import { env, requireEnv } from '../config/env.js';
import { engagementRate } from './metrics.js';
import { providerError } from '../utils/providerErrors.js';
import { safeNumber } from '../utils/numbers.js';

function hashtagsFrom(text = '') {
  return [...new Set((text.match(/#[\w]+/g) || []).map((tag) => tag.toLowerCase()))];
}

function actorUrl() {
  return `https://api.apify.com/v2/acts/${encodeURIComponent(env.APIFY_INSTAGRAM_ACTOR)}/run-sync-get-dataset-items`;
}

function normalizeItem(item) {
  const owner = item.owner || item.ownerDetails || {};
  return {
    id: item.id || item.shortCode || item.shortcode || item.code,
    caption: item.caption || item.text || item.captionText || '',
    views: item.videoPlayCount || item.videoViewCount || item.playCount || item.viewCount || 0,
    likes: item.likesCount || item.likeCount || item.likes || item.like_count || 0,
    comments: item.commentsCount || item.commentCount || item.comments || item.comment_count || 0,
    creator: item.ownerUsername || item.username || item.ownerFullName || owner.username || owner.full_name,
    followerCount: item.ownerFollowersCount || item.followersCount || owner.followersCount || owner.edge_followed_by?.count || 0,
    timestamp: item.timestamp || item.takenAtTimestamp || item.taken_at || item.createdTime,
    duration: item.videoDuration || item.duration || item.video_duration || 0,
    transcript: item.transcript || item.videoTranscript || ''
  };
}

function getTranscriptWithFallback(item, caption) {
  const transcript = (item.transcript || item.videoTranscript || '').trim();
  if (transcript) {
    return {
      transcript,
      transcriptSegments: [],
      transcriptSource: item.transcript ? 'instagram-provider-transcript' : 'instagram-provider-videoTranscript',
      ingestionWarnings: []
    };
  }

  if (caption.trim()) {
    return {
      transcript: caption.trim(),
      transcriptSegments: [],
      transcriptSource: 'instagram-caption',
      ingestionWarnings: ['Instagram transcript was missing, so caption text was used for retrieval.']
    };
  }

  return {
    transcript: '',
    transcriptSegments: [],
    transcriptSource: 'missing',
    ingestionWarnings: ['Instagram transcript and caption were both missing.']
  };
}

export async function fetchInstagramReel(url) {
  requireEnv('APIFY_TOKEN', env.APIFY_TOKEN);

  let startRun;
  try {
    startRun = await axios.post(
      actorUrl(),
      {
        directUrls: [url],
        resultsType: 'posts',
        resultsLimit: 1,
        addParentData: true
      },
      {
        params: { token: env.APIFY_TOKEN },
        timeout: 120000
      }
    );
  } catch (error) {
    throw providerError('Apify Instagram request', error);
  }

  const item = startRun.data?.[0];
  if (!item) throw new Error('Instagram Reel data was not returned by Apify');

  const normalized = normalizeItem(item);
  const views = safeNumber(normalized.views);
  const likes = safeNumber(normalized.likes);
  const comments = safeNumber(normalized.comments);
  const transcriptResult = getTranscriptWithFallback({ ...item, transcript: normalized.transcript }, normalized.caption);

  return {
    platform: 'instagram',
    url,
    externalId: normalized.id || url,
    title: normalized.caption.slice(0, 120),
    creator: normalized.creator,
    followerCount: safeNumber(normalized.followerCount),
    hashtags: hashtagsFrom(normalized.caption),
    uploadDate: normalized.timestamp,
    durationSeconds: safeNumber(normalized.duration),
    metrics: {
      views,
      likes,
      comments,
      engagementRate: engagementRate({ likes, comments, views })
    },
    ...transcriptResult
  };
}
