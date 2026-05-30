import { QdrantClient } from '@qdrant/js-client-rest';
import { OpenAIEmbeddings } from '@langchain/openai';
import { env, requireEnv } from '../config/env.js';
import { stableId } from '../utils/ids.js';

const vectorSize = 1536;

function client() {
  return new QdrantClient({
    url: env.QDRANT_URL,
    apiKey: env.QDRANT_API_KEY || undefined
  });
}

function embeddings() {
  requireEnv('OPENAI_API_KEY', env.OPENAI_API_KEY);
  return new OpenAIEmbeddings({
    apiKey: env.OPENAI_API_KEY,
    model: 'text-embedding-3-small'
  });
}

export async function ensureCollection() {
  const qdrant = client();
  const collections = await qdrant.getCollections();
  const exists = collections.collections.some((collection) => collection.name === env.QDRANT_COLLECTION);
  if (!exists) {
    await qdrant.createCollection(env.QDRANT_COLLECTION, {
      vectors: { size: vectorSize, distance: 'Cosine' }
    });
  }
}

export async function upsertChunks({ runId, videoId, chunks }) {
  await ensureCollection();
  const embedder = embeddings();
  const vectors = await embedder.embedDocuments(chunks.map((chunk) => chunk.text));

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
  const [vector] = await embeddings().embedDocuments([query]);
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
