import dotenv from 'dotenv';

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT || 8080),
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/creator_rag',
  DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY || '',
  DEEPSEEK_BASE_URL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1',
  DEEPSEEK_MODEL: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
  QDRANT_URL: process.env.QDRANT_URL || 'http://127.0.0.1:6333',
  QDRANT_API_KEY: process.env.QDRANT_API_KEY || '',
  QDRANT_COLLECTION: process.env.QDRANT_COLLECTION || 'creator_video_chunks_local',
  EMBEDDING_PROVIDER: process.env.EMBEDDING_PROVIDER || 'local',
  EMBEDDING_DIMENSIONS: Number(process.env.EMBEDDING_DIMENSIONS || 384),
  YOUTUBE_API_KEY: process.env.YOUTUBE_API_KEY || '',
  APIFY_TOKEN: process.env.APIFY_TOKEN || ''
};

export function requireEnv(name, value) {
  if (!value) {
    throw new Error(`${name} is required for this operation`);
  }
}
