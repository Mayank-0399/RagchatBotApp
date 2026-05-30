import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';
import { Video } from '../models/Video.js';
import { makeRunId } from '../utils/ids.js';
import { fetchInstagramReel } from './instagramService.js';
import { upsertChunks } from './vectorStore.js';
import { fetchYouTubeVideo } from './youtubeService.js';

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 900,
  chunkOverlap: 140
});

function normalizeTranscript(video) {
  return [video.title, video.creator, video.transcript].filter(Boolean).join('\n\n');
}

async function persistVideo({ runId, videoId, payload }) {
  const saved = await Video.findOneAndUpdate(
    { runId, videoId },
    { ...payload, runId, videoId },
    { upsert: true, new: true }
  );

  const docs = await splitter.createDocuments([normalizeTranscript(payload)]);
  const chunks = docs.map((doc, chunkIndex) => ({
    chunkIndex,
    text: doc.pageContent
  }));

  await upsertChunks({ runId, videoId, chunks });
  return saved;
}

export async function ingestPair({ youtubeUrl, instagramUrl }) {
  const runId = makeRunId();
  const [youtube, instagram] = await Promise.all([
    fetchYouTubeVideo(youtubeUrl),
    fetchInstagramReel(instagramUrl)
  ]);

  const [videoA, videoB] = await Promise.all([
    persistVideo({ runId, videoId: 'A', payload: youtube }),
    persistVideo({ runId, videoId: 'B', payload: instagram })
  ]);

  return { runId, videos: [videoA, videoB] };
}
