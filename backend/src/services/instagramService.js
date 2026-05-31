import axios from 'axios';
import { env, requireEnv } from '../config/env.js';
import { engagementRate } from './metrics.js';

function hashtagsFrom(text = '') {
  return [...new Set((text.match(/#[\w]+/g) || []).map((tag) => tag.toLowerCase()))];
}

function getTranscriptWithFallback(item, caption) {
  const transcript = (item.transcript || item.videoTranscript || '').trim();
  if (transcript) {
    return {
      transcript,
      transcriptSource: item.transcript ? 'instagram-provider-transcript' : 'instagram-provider-videoTranscript',
      ingestionWarnings: []
    };
  }

  if (caption.trim()) {
    return {
      transcript: caption.trim(),
      transcriptSource: 'instagram-caption',
      ingestionWarnings: ['Instagram transcript was missing, so caption text was used for retrieval.']
    };
  }

  return {
    transcript: '',
    transcriptSource: 'missing',
    ingestionWarnings: ['Instagram transcript and caption were both missing.']
  };
}

export async function fetchInstagramReel(url) {
  requireEnv('APIFY_TOKEN', env.APIFY_TOKEN);

  const startRun = await axios.post(
    `https://api.apify.com/v2/acts/apify~instagram-reel-scraper/run-sync-get-dataset-items?token=${env.APIFY_TOKEN}`,
    {
      directUrls: [url],
      resultsLimit: 1,
      addParentData: true
    },
    { timeout: 120000 }
  );

  const item = startRun.data?.[0];
  if (!item) throw new Error('Instagram Reel data was not returned by Apify');

  const caption = item.caption || item.text || '';
  const views = Number(item.videoPlayCount || item.videoViewCount || item.playCount || 0);
  const likes = Number(item.likesCount || item.likeCount || 0);
  const comments = Number(item.commentsCount || item.commentCount || 0);
  const transcriptResult = getTranscriptWithFallback(item, caption);

  return {
    platform: 'instagram',
    url,
    externalId: item.id || item.shortCode || url,
    title: caption.slice(0, 120),
    creator: item.ownerUsername || item.username || item.ownerFullName,
    followerCount: Number(item.ownerFollowersCount || item.followersCount || 0),
    hashtags: hashtagsFrom(caption),
    uploadDate: item.timestamp || item.takenAtTimestamp,
    durationSeconds: Number(item.videoDuration || item.duration || 0),
    metrics: {
      views,
      likes,
      comments,
      engagementRate: engagementRate({ likes, comments, views })
    },
    ...transcriptResult
  };
}
