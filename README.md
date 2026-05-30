# Creator RAG Chatbot
Day 1 build for a MERN-based RAG chatbot that compares one YouTube video and one Instagram Reel. The end product will ingest live metadata and transcripts, chunk and embed the transcripts, store them in a vector DB, and stream cited answers through a chat UI with memory.

## Day 1 


- Created the MERN scaffold: React/Vite frontend, Express/Node backend, MongoDB models.
- Added LangChain-based RAG service boundaries using `ChatOpenAI`, OpenAI embeddings, and Qdrant.
- Added dynamic ingestion routes for YouTube and Instagram Reel URLs.
- Added engagement rate calculation: `(likes + comments) / views * 100`.
- Added transcript chunking, embedding, and Qdrant upsert with `video_id` tags.
- Added streaming chat endpoint over Server-Sent Events.
- Added memory persistence in MongoDB.
- Added side-by-side video cards plus chat panel.
- Added `.env.example` and this README.





## Tech Stack Used

### Frontend: React with Vite
React is fast enough for a streaming chat interface and Vite keeps local development simple. Next.js is strong for production apps with routing, SSR, and app-level auth, but this assignment needs a low-latency tool UI more than SEO or server-rendered pages. Vite reduces moving parts for Day 1 and is cheaper to host as static assets.
### Backend: Node.js and Express

This keeps the project in the MERN stack as requested. FastAPI is excellent for Python-first AI apps and has stronger native access to some transcript tooling, but using Node avoids splitting the team across two languages. LangChain JS is mature enough for this workflow.

### Database: MongoDB

MongoDB stores video metadata, normalized metrics, transcripts, and chat memory. It fits the flexible shape of social metadata because YouTube and Instagram do not return identical fields. PostgreSQL is stronger for relational analytics, but MongoDB is faster to iterate with for MERN and flexible provider payloads.

### Vector DB: Qdrant

Qdrant is the best Day 1 choice because it runs locally, has a clean hosted path, supports metadata filtering, and avoids Pinecone cost before the app has traffic. Pinecone is excellent when fully managed scale is the priority. pgvector is good when the team wants one database, but separating vector search from Mongo keeps retrieval performance easier to scale.

### Orchestration: LangChain

LangChain is used for chunking, embeddings, and LLM orchestration. LangGraph may become useful on Day 3 or Day 4 if the app needs a multi-step agent workflow with durable state. For Day 1, LangChain is lighter and gets the RAG loop working faster.

### Embeddings: `text-embedding-3-small`

This is the cost-conscious default. It is cheap, fast, and strong enough for transcript retrieval. Higher-end embeddings can improve quality, but for 1000 creators a day, the smaller model is the better starting point.



## Cost and Scale Reasoning

For 1000 creators a day, assume each creator compares two videos. The cheapest high-quality path is:

- Ingest each unique video once and cache by platform video ID.
- Store normalized metadata in MongoDB.
- Embed transcript chunks once and reuse them for every chat turn.
- Use Qdrant metadata filters by `runId` and `videoId`.
- Stream answers from a lower-cost model by default.
- Upgrade only difficult or paid-tier questions to a larger model.

The main cost risk is not chat. It is repeated ingestion, transcription, and embedding. Caching and deduplication matter more than shaving a few tokens from prompts. If transcript APIs fail and Whisper is needed often, batching audio transcription jobs becomes the next optimization.

## Local Setup

```bash
npm run install:all
cp .env.example .env
npm run dev
```

MongoDB and Qdrant need to be running locally or replaced with hosted URLs in `.env`.

Example Qdrant local run:

```bash
docker run -p 6333:6333 qdrant/qdrant
```

## Environment Variables

```bash
OPENAI_API_KEY=
MONGODB_URI=mongodb://127.0.0.1:27017/creator_rag
QDRANT_URL=http://127.0.0.1:6333
QDRANT_API_KEY=
QDRANT_COLLECTION=creator_video_chunks
YOUTUBE_API_KEY=
APIFY_TOKEN=
PORT=8080
CLIENT_ORIGIN=http://localhost:5173
```

## API

### Ingest Videos

```http
POST /api/videos/ingest
Content-Type: application/json

{
  "youtubeUrl": "https://www.youtube.com/watch?v=...",
  "instagramUrl": "https://www.instagram.com/reel/..."
}
```

Returns a `runId` and both normalized video documents.

### Stream Chat

```http
POST /api/chat/stream
Content-Type: application/json

{
  "runId": "dynamic-run-id",
  "question": "Why did Video A get more engagement than Video B?"
}
```

Returns Server-Sent Events with streamed answer tokens and final citations.

## Known Day 1 Gaps

- Instagram transcript access depends on the provider response. Day 2 adds fallback transcription.
- YouTube captions can be unavailable. Day 2 adds `yt-dlp` plus Whisper fallback.
- No auth, queues, deployment config, or automated tests yet.
- No Loom yet because the requested scope for today is Day 1 only.
