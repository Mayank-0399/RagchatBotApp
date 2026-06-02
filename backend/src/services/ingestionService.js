import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { VideoAsset } from '../models/VideoAsset.js';
import { Video } from '../models/Video.js';
import { makeRunId, stableId } from '../utils/ids.js';
import { safeNumber } from '../utils/numbers.js';
import { fetchInstagramReel } from './instagramService.js';
import { firstFiveSecondHook } from './hookService.js';
import { upsertChunks } from './vectorStore.js';
import { fetchYouTubeVideo, getYouTubeId } from './youtubeService.js';

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 900,
  chunkOverlap: 140
});

function normalizeTranscript(video) {
  return [
    `Title: ${video.title || ''}`,
    `Creator: ${video.creator || ''}`,
    `Hook: ${video.hookText || ''}`,
    video.transcript
  ]
    .filter(Boolean)
    .join('\n\n');
}

function cleanPayload(payload) {
  return {
    ...payload,
    followerCount: safeNumber(payload.followerCount),
    durationSeconds: safeNumber(payload.durationSeconds),
    metrics: {
      views: safeNumber(payload.metrics?.views),
      likes: safeNumber(payload.metrics?.likes),
      comments: safeNumber(payload.metrics?.comments),
      engagementRate: safeNumber(payload.metrics?.engagementRate)
    },
    transcriptSegments: (payload.transcriptSegments || []).map((segment) => ({
      text: segment.text || '',
      startMs: safeNumber(segment.startMs),
      durationMs: safeNumber(segment.durationMs)
    }))
  };
}

async function persistVideo({ runId, videoId, payload }) {
  const clean = cleanPayload(payload);
  const document = {
    ...clean,
    runId,
    videoId,
    hookText: firstFiveSecondHook(clean)
  };

  const saved = await Video.findOneAndUpdate(
    { runId, videoId },
    document,
    { upsert: true, new: true }
  );

  const docs = await splitter.createDocuments([normalizeTranscript(document)]);
  const chunks = docs.map((doc, chunkIndex) => ({
    chunkIndex,
    text: doc.pageContent
  }));

  await upsertChunks({ runId, videoId, chunks });
  return saved;
}

async function getCachedOrFetch({ sourceKey, platform, fetcher }) {
  const cached = await VideoAsset.findOne({ sourceKey }).lean();
  if (cached) {
    return {
      ...cleanPayload(cached.payload),
      cacheHit: true,
      ingestionWarnings: [...(cached.payload.ingestionWarnings || []), 'Loaded from cached video asset.']
    };
  }

  const payload = cleanPayload(await fetcher());
  await VideoAsset.findOneAndUpdate(
    { sourceKey },
    {
      sourceKey,
      platform,
      externalId: payload.externalId,
      url: payload.url,
      payload
    },
    { upsert: true, new: true }
  );

  return { ...payload, cacheHit: false };
}

export async function ingestPair({ youtubeUrl, instagramUrl }) {
  const runId = makeRunId();
  const youtubeId = getYouTubeId(youtubeUrl);
  const youtubeKey = youtubeId ? `youtube:${youtubeId}` : `youtube-url:${stableId(youtubeUrl)}`;
  const instagramKey = `instagram-url:${stableId(instagramUrl)}`;

  const [youtube, instagram] = await Promise.all([
    getCachedOrFetch({
      sourceKey: youtubeKey,
      platform: 'youtube',
      fetcher: () => fetchYouTubeVideo(youtubeUrl)
    }),
    getCachedOrFetch({
      sourceKey: instagramKey,
      platform: 'instagram',
      fetcher: () => fetchInstagramReel(instagramUrl)
    })
  ]);

  const [videoA, videoB] = await Promise.all([
    persistVideo({ runId, videoId: 'A', payload: youtube }),
    persistVideo({ runId, videoId: 'B', payload: instagram })
  ]);

  return {
    runId,
    videos: [videoA, videoB],
    cache: {
      youtube: Boolean(youtube.cacheHit),
      instagram: Boolean(instagram.cacheHit)
    }
  };
}
