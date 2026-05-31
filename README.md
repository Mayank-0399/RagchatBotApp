# Creator RAG Chatbot

This is a MERN RAG chatbot for comparing one YouTube video against one Instagram Reel. The goal is simple: paste two URLs, pull the useful creator/video data, calculate engagement, store transcript chunks in a vector DB, and let a creator ask questions with streamed, cited answers.

I am building this in days, not pretending the whole production system appeared in one commit.

## Where It Stands Now

Day 1 got the basic app running: React/Vite frontend, Express backend, MongoDB models, Qdrant vector storage, LangChain chat flow, ingestion routes, streaming responses, and a side-by-side UI.

Day 2 is now focused on reliability and cost:

- Switched the chat model from OpenAI to DeepSeek because OpenAI credits are exhausted.
- Removed OpenAI embeddings from the runtime path.
- Added local zero-cost embeddings so ingestion and retrieval can still work without paid embedding APIs.
- Added transcript fallback handling for YouTube when captions are missing.
- Added transcript fallback handling for Instagram when the provider gives caption text but no transcript.
- Added `transcriptSource` and `ingestionWarnings` to saved video records, so the UI can show whether an answer is based on captions, provider transcript, caption fallback, or weak fallback text.
- Changed the default Qdrant collection to `creator_video_chunks_local` because local embeddings use a different vector size than OpenAI embeddings.
- Updated the UI to show transcript source/warnings on each video card.

That is enough for Day 2. The remaining work should be quality hardening, evaluation, scale controls, and the final Loom/demo pass.

## Five-Day Build Plan

Day 1 was the foundation: app scaffold, backend routes, Mongo models, LangChain service, Qdrant writes, streaming chat, and a working UI.

Day 2 is the boring but important part: provider fallbacks, cheaper model setup, and making missing transcript data visible instead of silently lying to the user.

Day 3 should improve answer quality. I would tune prompts, make citation formatting cleaner, add hook-specific parsing for the first five seconds, and add tests around engagement rate, chunk tagging, fallback behavior, and streamed chat parsing.

Day 4 should be scale work. Add caching by platform video ID, background ingestion jobs, rate limits, token/cost logging, Mongo indexes, and a cleaner deployment setup.

Day 5 should be the submission pass: deploy it, run two real URLs end to end, record Loom, clean commits, and write the final GitHub README like a real product handoff.

## Tech Choices

### MERN

I stayed with MERN because the assignment asked for it and because it keeps the app in one language. FastAPI would be very comfortable for AI/transcription work, but it would split the stack. For this kind of assignment, a clean Node backend is easier to review and faster to run locally.

### React + Vite

Next.js is great when routing, SSR, auth, and server components matter. Here, the first screen is the product: two video cards and a chat panel. Vite is lighter and gets out of the way.

### Express

Express is plain, boring, and good here. The backend needs JSON routes, SSE streaming, provider calls, and database writes. It does not need a heavy framework yet.

### MongoDB

Video metadata from YouTube and Instagram is not perfectly symmetrical. MongoDB handles that nicely while still letting us index `runId`, `videoId`, and platform IDs later for caching.

### Qdrant

Qdrant is cheap to run locally, easy to move to a hosted setup, and supports metadata filters. Pinecone is a good managed option later, but Qdrant is better for Day 1/Day 2 because it avoids early platform cost.

### LangChain

LangChain is used for the RAG orchestration pieces. LangGraph may be useful later if ingestion becomes a multi-step durable workflow, but for now LangChain is enough and keeps the code readable.

### DeepSeek

The chat model now uses DeepSeek through LangChain's OpenAI-compatible chat client. This keeps the code close to the normal LangChain flow while avoiding OpenAI API usage.

### Local Embeddings

Because the OpenAI key is exhausted, embeddings are now local and free. The current implementation is deterministic lexical hashing: not as semantically strong as BGE, E5, Cohere, or OpenAI embeddings, but good enough for a Day 2 no-cost demo and it keeps the full RAG pipeline alive.

For production, I would move to BGE/E5 hosted behind a small embedding service, or use a paid embedding API if quality matters more than infra simplicity. The current local embedding path is the lowest-cost option, not the highest-quality option.

## Cost and Scale Thinking

For 1000 creators a day, the expensive part is not just the LLM answer. It is repeated ingestion, transcription, and embedding.

The cheapest sane architecture is:

- Cache every video by platform ID.
- Never re-transcribe or re-embed a video that was already processed.
- Store metadata and chat memory in MongoDB.
- Store transcript chunks in Qdrant with `runId`, `videoId`, and platform metadata.
- Use DeepSeek or another low-cost model for normal answers.
- Only use a stronger model for premium/deeper analysis.
- Run transcript fallback jobs in the background instead of blocking the UI forever.

The current Day 2 setup is low-cost because DeepSeek handles chat and local embeddings cost nothing. The quality tradeoff is retrieval: local lexical embeddings are weaker than real semantic embeddings. If this were going to production tomorrow, I would use BGE/E5 or another cheap embedding model instead of the current fallback.

## Local Setup

```bash
npm run install:all
copy .env.example .env
npm run dev
```

Run MongoDB and Qdrant locally, or point the env vars to hosted instances.

```bash
docker run -p 6333:6333 qdrant/qdrant
```

## Environment

```bash
DEEPSEEK_API_KEY=
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
DEEPSEEK_MODEL=deepseek-chat
MONGODB_URI=mongodb://127.0.0.1:27017/creator_rag
QDRANT_URL=http://127.0.0.1:6333
QDRANT_API_KEY=
QDRANT_COLLECTION=creator_video_chunks_local
EMBEDDING_PROVIDER=local
EMBEDDING_DIMENSIONS=384
YOUTUBE_API_KEY=
APIFY_TOKEN=
PORT=8080
CLIENT_ORIGIN=http://localhost:5173
```

## API Shape

Ingest:

```http
POST /api/videos/ingest
Content-Type: application/json

{
  "youtubeUrl": "https://www.youtube.com/watch?v=...",
  "instagramUrl": "https://www.instagram.com/reel/..."
}
```

Chat:

```http
POST /api/chat/stream
Content-Type: application/json

{
  "runId": "dynamic-run-id",
  "question": "Why did Video A get more engagement than Video B?"
}
```

The chat route streams Server-Sent Events and returns citations at the end.

## Still Not Done

- No Loom yet.
- No production deployment yet.
- No background queue yet.
- No auth or rate limits yet.
- No automated tests yet.
- Instagram still depends on the provider returning enough data. Day 2 records fallbacks honestly, but Day 3/Day 4 should improve transcription reliability with a proper audio fallback.
