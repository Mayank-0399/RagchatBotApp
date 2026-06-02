# Creator RAG Chatbot

This repo is a MERN RAG chatbot for comparing a YouTube video with an Instagram Reel. The user enters two URLs, the backend pulls metadata and transcript text, calculates engagement rate, chunks and embeds the transcript, stores the chunks in Qdrant, and gives answers back through a chat UI with memory and citations.


## What The App Does

The app takes:
- one YouTube video URL
- one Instagram Reel URL

It returns:

- title
- creator
- follower/subscriber count when the provider exposes it
- views
- likes
- comments
- upload date
- duration
- hashtags
- transcript source
- ingestion warnings
- engagement rate: `(likes + comments) / views * 100`

Then it lets a creator ask questions like:

- Why did Video A get more engagement than Video B?
- What's the engagement rate of each?
- Compare the hooks in the first 5 seconds.
- Who's the creator of Video B and what's their follower count?
- Suggest improvements for B based on what worked in A.

Answers stream through Server-Sent Events. Transcript-based claims cite chunks like `[A:chunk-0]`; metric claims are instructed to cite metadata like `[metadata:A]`.

## Current State

Day 1 was the base build: React/Vite frontend, Express backend, Mongo models, Qdrant storage, LangChain RAG service, dynamic ingestion routes, SSE chat, and the side-by-side UI.

Day 2 moved the app away from OpenAI because the OpenAI key was exhausted. Chat now uses DeepSeek through LangChain's OpenAI-compatible client. Embeddings use a local deterministic embedding fallback so the RAG path still works without paid embedding calls. I also added transcript fallbacks and made transcript quality visible in the UI.

Day 3 improved answer quality. The backend now extracts a first-five-seconds hook when timed transcript segments exist, falls back to the opening transcript words when they do not, sends hook context into the RAG prompt, and logs warnings when transcript quality is weak. I also added focused backend tests for engagement math, local embeddings, and hook extraction.

Day 4 added scale controls: cached video assets, request rate limits, usage logging, token estimation, a Qdrant collection split for local embeddings, and Docker Compose for MongoDB + Qdrant.

Day 5 added the final handoff material: this README, a Loom demo script, and a submission checklist with the commit flow.

## Tech Stack

### Frontend

React with Vite. I picked Vite instead of Next.js because this is a tool UI, not a content site. The first screen needs to be the actual product: two video cards and a chat panel. Vite keeps the build light and easy to run.

### Backend

Node.js with Express. This keeps the project in the MERN lane. FastAPI would also be good for AI work, especially if Whisper transcription becomes a Python-heavy pipeline, but one-language full stack is cleaner for this assignment.

### Database

MongoDB stores normalized video runs, cached video assets, chat memory, and usage logs. Social video metadata is uneven across platforms, so Mongo's flexible documents fit better than forcing everything into rigid relational tables this early.

### Vector DB

Qdrant stores transcript chunks with payload filters like `runId`, `videoId`, `chunkIndex`, and `source`. Qdrant is cheap locally, easy to run with Docker, and can move to hosted Qdrant later. Pinecone is still a strong managed choice, but Qdrant is better for a low-cost demo and early scale testing.

### RAG / Orchestration

LangChain is used for text splitting and chat orchestration. LangGraph would make sense if ingestion becomes a durable multi-step workflow with queues, retries, and human review, but LangChain is enough for the current RAG loop.

### LLM

Gemini is used for chat because it is cheaper for this setup and works really well as they gave me free credits
### Embeddings

Right now embeddings are local deterministic lexical embeddings. That means zero API cost and no OpenAI dependency. The tradeoff is retrieval quality: this is not as semantically strong as BGE, E5, Cohere, or OpenAI embeddings.

For production, I would replace the local fallback with BGE/E5 or another real semantic embedding model. If budget matters more than infra simplicity, self-hosting BGE/E5 is the better long-term path. If speed of operations matters more, a managed embedding API is easier.

## Cost And Scale Reasoning

For 1000 creators per day, assume each creator compares two videos. That is 2000 video URLs per day before caching.

The expensive mistake would be re-processing the same videos again and again. The app now caches video assets by platform/source key, so repeated demos or repeated creator analyses can reuse the same normalized payload. The same idea should be extended in production to cache transcripts, audio downloads, embeddings, and provider responses.

The lowest-cost practical architecture is:

- cache by platform video ID or stable URL key
- fetch metadata once
- transcribe once
- embed once
- store transcript chunks in Qdrant
- store metadata/chat memory in MongoDB
- stream answers with a low-cost model by default
- only upgrade to a stronger model for premium analysis
- run retries/transcription fallbacks in a background queue

Gemini is the perfect thing for this because it just helps 

## Setup

Install everything:

```bash
npm run install:all
```

Create your env file:

```bash
copy .env.example .env
```

Start MongoDB and Qdrant:
you can use mongoAtlas connection string and Qdrant api key from their platform make sure to use gemini model (if using) greater than 1.5 flash as only this will run because google has closed the support for models till 1.5 flash

```bash
docker compose up -d
```

Run the app:

```bash
npm run dev
```

Frontend: `http://localhost:5173`  
Backend: `http://localhost:8080`

## Environment Variables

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
APIFY_INSTAGRAM_ACTOR=apify~instagram-scraper
PORT=8080
CLIENT_ORIGIN=http://localhost:5173
CHAT_RATE_LIMIT_PER_MINUTE=20
INGEST_RATE_LIMIT_PER_MINUTE=4
```

You will need a YouTube Data API key and an Apify token for the current provider path.

## API

Ingest two videos:

```http
POST /api/videos/ingest
Content-Type: application/json

{
  "youtubeUrl": "https://www.youtube.com/watch?v=...",
  "instagramUrl": "https://www.instagram.com/reel/..."
}
```

Stream a chat answer:

```http
POST /api/chat/stream
Content-Type: application/json

{
  "runId": "dynamic-run-id",
  "question": "Why did Video A get more engagement than Video B?"
}
```

## Checks

```bash
npm --prefix backend test
npm --prefix backend run check
npm --prefix frontend run build
```

or:

```bash
npm run test
npm run check
```

## Demo Notes

Use [docs/loom-demo-script.md](docs/loom-demo-script.md) for the recording flow.

The demo should show:

- two real URLs
- dynamic ingestion
- side-by-side metrics
- engagement rate
- transcript source/warnings
- streaming chat
- citations
- memory across follow-up turns
- cache hit on repeated ingestion
- cost/scaling explanation

Use [docs/submission-checklist.md](docs/submission-checklist.md) before sending the GitHub link.

## Known Limitations

Instagram data depends on the provider. If Apify does not return transcript text, the app uses caption text and says so.

YouTube captions are not guaranteed. If captions are unavailable, the app falls back to title and description and records a warning.

Local embeddings are cheap but not best-in-class. They are acceptable for a no-cost demo path, but a production build should use BGE/E5, Cohere, OpenAI embeddings, or another real semantic embedding model.

The rate limiter is in-memory. That is fine locally, but production should move limits to Redis or the API gateway.

The cache is useful but still simple. Production should cache raw provider responses, transcript artifacts, audio transcription outputs, and embedding version metadata.

I did not record the Loom or push to GitHub from this environment. The repo now includes the script and checklist needed to do that cleanly from the local machine.
