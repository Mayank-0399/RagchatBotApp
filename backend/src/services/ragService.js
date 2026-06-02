import { ChatMessage } from '../models/ChatMessage.js';
import { UsageLog } from '../models/UsageLog.js';
import { Video } from '../models/Video.js';
import { env, requireEnv } from '../config/env.js';
import { estimateTokens } from './costService.js';
import { describeHook } from './hookService.js';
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
    `Transcript source: ${video.transcriptSource || 'unknown'}`,
    `Hook: ${video.hookText || 'unknown'}`,
    `Warnings: ${(video.ingestionWarnings || []).join(' | ') || 'none'}`,
    `Hashtags: ${(video.hashtags || []).join(', ') || 'none'}`
  ].join('\n');
}

function formatChunks(chunks) {
  return chunks
    .map((chunk) => `[${chunk.source}] ${chunk.text}`)
    .join('\n\n');
}

function fallbackChunks(videos, limit = 6) {
  const chunks = [];

  for (const video of videos) {
    const text = [video.hookText, video.transcript].filter(Boolean).join('\n\n').replace(/\s+/g, ' ').trim();
    if (!text) continue;

    const size = 850;
    for (let index = 0; index < text.length && chunks.length < limit; index += size) {
      const chunkIndex = Math.floor(index / size);
      chunks.push({
        score: 0,
        runId: video.runId,
        videoId: video.videoId,
        chunkIndex,
        text: text.slice(index, index + size),
        source: `${video.videoId}:mongo-fallback-${chunkIndex}`
      });
    }
  }

  return chunks;
}

function geminiUrl() {
  const base = env.GEMINI_BASE_URL.replace(/\/$/, '');
  return `${base}/models/${env.GEMINI_MODEL}:streamGenerateContent?alt=sse&key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
}

async function parseProviderError(response) {
  const text = await response.text();
  try {
    const json = JSON.parse(text);
    return json.error?.message || json.message || text;
  } catch {
    return text || response.statusText;
  }
}

async function streamDeepSeek({ messages, onToken }) {
  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: env.DEEPSEEK_MODEL,
      temperature: 0.2,
      stream: true,
      messages
    })
  });

  if (!response.ok) {
    const detail = await parseProviderError(response);
    throw new Error(`DeepSeek request failed (${response.status}): ${detail}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const event of events) {
      const lines = event.split('\n').filter((line) => line.startsWith('data:'));
      for (const line of lines) {
        const data = line.replace(/^data:\s*/, '').trim();
        if (!data || data === '[DONE]') continue;

        const payload = JSON.parse(data);
        const token = payload.choices?.[0]?.delta?.content || '';
        if (token) {
          answer += token;
          onToken(token);
        }
      }
    }
  }

  return answer;
}

function messagesToGemini(messages) {
  const system = messages.find((message) => message.role === 'system')?.content || '';
  const userText = messages
    .filter((message) => message.role !== 'system')
    .map((message) => message.content)
    .join('\n\n');

  return {
    system_instruction: {
      parts: [{ text: system }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userText }]
      }
    ],
    generationConfig: {
      temperature: 0.2
    }
  };
}

async function streamGemini({ messages, onToken }) {
  const response = await fetch(geminiUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(messagesToGemini(messages))
  });

  if (!response.ok) {
    const detail = await parseProviderError(response);
    throw new Error(`Gemini request failed (${response.status}): ${detail}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let answer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    
    for (let i = 0; i < lines.length - 1; i++) {
      const line = lines[i].trim();
      if (line.startsWith('data: ')) {
        try {
          const data = line.slice(6);
          const payload = JSON.parse(data);
          const token = payload.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (token) {
            answer += token;
            onToken(token);
          }
        } catch (e) {
          // Ignore parse errors
        }
      }
    }
    
    buffer = lines[lines.length - 1];
  }

  return answer;
}

async function streamLlm({ messages, onToken }) {
  return streamGemini({ messages, onToken });
}

export async function answerQuestion({ runId, question, onToken }) {
  requireEnv('GEMINI_API_KEY', env.GEMINI_API_KEY);

  const [videos, memory] = await Promise.all([
    Video.find({ runId }).sort({ videoId: 1 }).lean(),
    ChatMessage.find({ runId }).sort({ createdAt: -1 }).limit(8).lean()
  ]);

  if (videos.length < 2) {
    throw new Error('Run not found or videos are not ingested yet');
  }

  let retrievalWarning = '';
  let chunks = [];
  try {
    chunks = await searchChunks({ runId, query: question });
  } catch (error) {
    retrievalWarning = `${error.message}. Used Mongo transcript fallback for this answer.`;
    chunks = fallbackChunks(videos);
  }

  const messages = [
    {
      role: 'system',
      content:
        'You are a creator analytics RAG assistant. Be direct, practical, and evidence-led. Cite transcript claims with [A:chunk-0] style sources and metric claims with [metadata:A] or [metadata:B]. If transcript fallback quality is weak, say so. Never invent missing metrics.'
    },
    {
      role: 'user',
      content: `Video metadata:\n${videos.map(formatVideo).join('\n\n')}\n\nRetrieval note: ${
        retrievalWarning || 'Qdrant vector retrieval succeeded.'
      }\n\nHook quick view:\n${videos
        .map(describeHook)
        .join('\n')}\n\nRecent conversation:\n${memory
        .reverse()
        .map((msg) => `${msg.role}: ${msg.content}`)
        .join('\n')}\n\nRetrieved transcript chunks:\n${formatChunks(chunks)}\n\nQuestion: ${question}`
    }
  ];
  const promptText = messages.map((message) => message.content).join('\n\n');

  await ChatMessage.create({ runId, role: 'user', content: question });

  const answer = await streamLlm({ messages, onToken });

  const citations = chunks.map((chunk) => ({
    videoId: chunk.videoId,
    chunkIndex: chunk.chunkIndex,
    source: chunk.source
  }));

  await ChatMessage.create({ runId, role: 'assistant', content: answer, citations });
  await UsageLog.create({
    runId,
    provider: 'gemini',
    model: env.GEMINI_MODEL,
    promptCharacters: promptText.length,
    answerCharacters: answer.length,
    estimatedInputTokens: estimateTokens(promptText),
    estimatedOutputTokens: estimateTokens(answer),
    retrievedChunks: chunks.length
  });

  return { answer, citations };
}
