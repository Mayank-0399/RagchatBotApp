import { ChatOpenAI } from '@langchain/openai';
import { ChatMessage } from '../models/ChatMessage.js';
import { Video } from '../models/Video.js';
import { env, requireEnv } from '../config/env.js';
import { searchChunks } from './vectorStore.js';

function formatVideo(video) {
  return [
    `Video ${video.videoId} (${video.platform})`,
    `Creator: ${video.creator || 'unknown'}`,
    `Followers: ${video.followerCount ?? 'unknown'}`,
    `Views: ${video.metrics?.views ?? 0}`,
    `Likes: ${video.metrics?.likes ?? 0}`,
    `Comments: ${video.metrics?.comments ?? 0}`,
    `Engagement rate: ${video.metrics?.engagementRate ?? 0}%`,
    `Upload date: ${video.uploadDate || 'unknown'}`,
    `Duration: ${video.durationSeconds || 0}s`,
    `Hashtags: ${(video.hashtags || []).join(', ') || 'none'}`
  ].join('\n');
}

function formatChunks(chunks) {
  return chunks
    .map((chunk) => `[${chunk.source}] ${chunk.text}`)
    .join('\n\n');
}

export async function answerQuestion({ runId, question, onToken }) {
  requireEnv('DEEPSEEK_API_KEY', env.DEEPSEEK_API_KEY);

  const [videos, memory, chunks] = await Promise.all([
    Video.find({ runId }).sort({ videoId: 1 }).lean(),
    ChatMessage.find({ runId }).sort({ createdAt: -1 }).limit(8).lean(),
    searchChunks({ runId, query: question })
  ]);

  if (videos.length < 2) {
    throw new Error('Run not found or videos are not ingested yet');
  }

  const model = new ChatOpenAI({
    apiKey: env.DEEPSEEK_API_KEY,
    model: env.DEEPSEEK_MODEL,
    temperature: 0.2,
    streaming: true,
    configuration: {
      baseURL: env.DEEPSEEK_BASE_URL
    }
  });

  const messages = [
    {
      role: 'system',
      content:
        'You are a creator analytics RAG assistant. Answer with concise reasoning, compare both videos, cite every claim using sources like [A:chunk-0] or metadata labels, and never invent missing metrics.'
    },
    {
      role: 'user',
      content: `Video metadata:\n${videos.map(formatVideo).join('\n\n')}\n\nRecent conversation:\n${memory
        .reverse()
        .map((msg) => `${msg.role}: ${msg.content}`)
        .join('\n')}\n\nRetrieved transcript chunks:\n${formatChunks(chunks)}\n\nQuestion: ${question}`
    }
  ];

  await ChatMessage.create({ runId, role: 'user', content: question });

  let answer = '';
  const stream = await model.stream(messages);
  for await (const chunk of stream) {
    const token = chunk.content || '';
    answer += token;
    onToken(token);
  }

  const citations = chunks.map((chunk) => ({
    videoId: chunk.videoId,
    chunkIndex: chunk.chunkIndex,
    source: chunk.source
  }));

  await ChatMessage.create({ runId, role: 'assistant', content: answer, citations });
  return { answer, citations };
}
