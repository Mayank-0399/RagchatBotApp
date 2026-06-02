import { QdrantClient } from '@qdrant/js-client-rest';
import { env } from '../config/env.js';
import { stableUuid } from '../utils/ids.js';
import { embedDocuments } from './localEmbeddings.js';

function client() {
  return new QdrantClient({
    url: env.QDRANT_URL,
    apiKey: env.QDRANT_API_KEY || undefined
  });
}

function qdrantError(action, error) {
  const detail =
    error.response?.data?.status?.error ||
    error.response?.data?.message ||
    error.data?.status?.error ||
    error.message ||
    'Unknown Qdrant error';

  return new Error(`Qdrant ${action} failed: ${detail}`);
}

export async function ensureCollection() {
  try {
    const qdrant = client();
    const collections = await qdrant.getCollections();
    const exists = collections.collections.some((collection) => collection.name === env.QDRANT_COLLECTION);
    if (!exists) {
      await qdrant.createCollection(env.QDRANT_COLLECTION, {
        vectors: { size: env.EMBEDDING_DIMENSIONS, distance: 'Cosine' }
      });
    }
  } catch (error) {
    throw qdrantError('collection check', error);
  }
}

export async function upsertChunks({ runId, videoId, chunks }) {
  await ensureCollection();
  const vectors = await embedDocuments(chunks.map((chunk) => chunk.text), env.EMBEDDING_DIMENSIONS);

  const points = chunks.map((chunk, index) => ({
    id: stableUuid(runId, videoId, String(chunk.chunkIndex)),
    vector: vectors[index],
    payload: {
      runId,
      videoId,
      chunkIndex: chunk.chunkIndex,
      text: chunk.text,
      source: `${videoId}:chunk-${chunk.chunkIndex}`
    }
  }));

  try {
    await client().upsert(env.QDRANT_COLLECTION, { points });
  } catch (error) {
    throw qdrantError('upsert', error);
  }
}

export async function searchChunks({ runId, query, limit = 6 }) {
  await ensureCollection();
  const [vector] = await embedDocuments([query], env.EMBEDDING_DIMENSIONS);
  let results;
  try {
    results = await client().search(env.QDRANT_COLLECTION, {
      vector,
      limit,
      filter: {
        must: [{ key: 'runId', match: { value: runId } }]
      },
      with_payload: true
    });
  } catch (error) {
    throw qdrantError('search', error);
  }

  return results.map((result) => ({
    score: result.score,
    ...result.payload
  }));
}
