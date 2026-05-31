import { QdrantClient } from '@qdrant/js-client-rest';
import { env } from '../config/env.js';
import { stableId } from '../utils/ids.js';
import { embedDocuments } from './localEmbeddings.js';

function client() {
  return new QdrantClient({
    url: env.QDRANT_URL,
    apiKey: env.QDRANT_API_KEY || undefined
  });
}

export async function ensureCollection() {
  const qdrant = client();
  const collections = await qdrant.getCollections();
  const exists = collections.collections.some((collection) => collection.name === env.QDRANT_COLLECTION);
  if (!exists) {
    await qdrant.createCollection(env.QDRANT_COLLECTION, {
      vectors: { size: env.EMBEDDING_DIMENSIONS, distance: 'Cosine' }
    });
  }
}

export async function upsertChunks({ runId, videoId, chunks }) {
  await ensureCollection();
  const vectors = await embedDocuments(chunks.map((chunk) => chunk.text), env.EMBEDDING_DIMENSIONS);

  const points = chunks.map((chunk, index) => ({
    id: stableId(runId, videoId, String(chunk.chunkIndex)),
    vector: vectors[index],
    payload: {
      runId,
      videoId,
      chunkIndex: chunk.chunkIndex,
      text: chunk.text,
      source: `${videoId}:chunk-${chunk.chunkIndex}`
    }
  }));

  await client().upsert(env.QDRANT_COLLECTION, { points });
}

export async function searchChunks({ runId, query, limit = 6 }) {
  await ensureCollection();
  const [vector] = await embedDocuments([query], env.EMBEDDING_DIMENSIONS);
  const results = await client().search(env.QDRANT_COLLECTION, {
    vector,
    limit,
    filter: {
      must: [{ key: 'runId', match: { value: runId } }]
    },
    with_payload: true
  });

  return results.map((result) => ({
    score: result.score,
    ...result.payload
  }));
}
