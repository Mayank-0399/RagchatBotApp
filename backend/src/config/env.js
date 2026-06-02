import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(configDir, '../../../.env');
const backendEnvPath = path.resolve(configDir, '../../.env');

dotenv.config({ path: rootEnvPath });
dotenv.config({ path: backendEnvPath, override: false });

function clean(value, fallback = '') {
  return (process.env[value] || fallback).trim();
}

export const env = {
  PORT: Number(process.env.PORT || 8080),
  CLIENT_ORIGIN: clean('CLIENT_ORIGIN', 'http://localhost:5173'),
  MONGODB_URI: clean('MONGODB_URI', 'mongodb://127.0.0.1:27017/creator_rag'),
  LLM_PROVIDER: clean('LLM_PROVIDER', 'gemini').toLowerCase(),
  GEMINI_API_KEY: clean('GEMINI_API_KEY'),
  GEMINI_MODEL: clean('GEMINI_MODEL', 'gemini-2-5-flash'),
  GEMINI_BASE_URL: clean('GEMINI_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta'),
  QDRANT_URL: clean('QDRANT_URL', 'http://127.0.0.1:6333'),
  QDRANT_API_KEY: clean('QDRANT_API_KEY'),
  QDRANT_COLLECTION: clean('QDRANT_COLLECTION', 'creator_video_chunks_local'),
  EMBEDDING_PROVIDER: clean('EMBEDDING_PROVIDER', 'local'),
  EMBEDDING_DIMENSIONS: Number(process.env.EMBEDDING_DIMENSIONS || 384),
  YOUTUBE_API_KEY: clean('YOUTUBE_API_KEY'),
  APIFY_TOKEN: clean('APIFY_TOKEN'),
  APIFY_INSTAGRAM_ACTOR: clean('APIFY_INSTAGRAM_ACTOR', 'apify~instagram-scraper'),
  CHAT_RATE_LIMIT_PER_MINUTE: Number(process.env.CHAT_RATE_LIMIT_PER_MINUTE || 20),
  INGEST_RATE_LIMIT_PER_MINUTE: Number(process.env.INGEST_RATE_LIMIT_PER_MINUTE || 4)
};

export function requireEnv(name, value) {
  if (!value) {
    throw new Error(`${name} is required for this operation`);
  }
}
