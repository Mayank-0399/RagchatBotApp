# Creator RAG Chatbot

basically this is a MERN RAG chatbot for comparing YouTube videos with Instagram Reels. you throw two URLs at it, it grabs metadata and transcript text, figures out engagement rate, chunks up the transcript, stores it in Qdrant, and then answers questions through a chat UI with memory and citations.


## What it does

you feed it:
- one YouTube video URL
- one Instagram Reel URL

you get back:

- title
- creator name
- follower/subscriber count (if available)
- views, likes, comments
- upload date & duration
- hashtags
- transcript source & warnings
- engagement rate: `(likes + comments) / views * 100`

then you can ask it stuff like:

- Why did Video A do better than B?
- whats the engagement rate for each?
- Compare the first 5 seconds of both
- Who's the creator of Video B?
- What can B improve based on A?

answers come back as streams. transcript stuff gets cited like `[A:chunk-0]` and metrics get cited like `[metadata:A]`.

## how it was built

Day 1: got the basics working - React/Vite frontend, Express backend, Mongo, Qdrant, LangChain for RAG, SSE for chat, side-by-side UI.

Day 2: added transcript fallbacks and made it so you can see transcript quality in the UI. using Gemini for chat now cuz free credits lol.

Day 3: made answers better. now it grabs the first 5 sec hook from transcripts if available, falls back to opening words if not. added hook context to the prompt and warnings if transcript is bad. also added some tests for the engagement math and embeddings.

Day 4: scaling stuff - caching video assets, rate limits, usage logging, token counting, Qdrant collections for local embeddings, and Docker Compose setup.

Day 5: finished up - wrote this README, demo script, submission checklist stuff.

## Tech Stack

### Frontend

React with Vite. i chose Vite over Next.js cuz this is a tool, not a blog. you want the actual product on the first load - two video cards + chat panel. Vite keeps everything lightweight and simple.

### Backend

Node.js with Express. keeps it all in the MERN stack which is nice. FastAPI would probably be better for heavy ML stuff but honestly one language for the whole thing is cleaner.

### Database

MongoDB for storing video runs, cached videos, chat history, and usage logs. social media metadata is messy across platforms so Mongo's flexible docs work better than rigid SQL tables for this.

### Vector DB

Qdrant stores transcript chunks with filters. its cheap to run locally with Docker and pretty easy. can move to hosted Qdrant later if needed. Pinecone is another option but Qdrant is better for a cheap demo.

### RAG stuff

LangChain for text splitting and chat. LangGraph would be overkill rn but maybe later if we need complex workflows.

### LLM

Gemini 2.5 Flash for chat - fast, good quality, and free credits so win win.

### Embeddings

local embeddings rn so zero API cost. tradeoff is they're not as good as real semantic models like BGE or OpenAI, but good enough for a free demo. for production we'd switch to BGE/E5 or self-host.

## Cost & Scaling

ok so if we have like 1000 creators per day comparing 2 videos each, thats 2000 URLs daily. the killer mistake would be processing the same videos over and over.

so the app caches by video ID/URL so if someone checks the same video twice we just reuse the data. same idea applies to transcripts, audio files, embeddings - cache everything once and reuse.

the cheapest way to do this:

- cache by video ID or stable URL
- fetch metadata once
- transcribe once
- embed once
- dump chunks in Qdrant
- store metadata/chat in MongoDB
- use a cheap model by default
- upgrade to a better model for premium stuff
- handle retries and fallbacks in background

Gemini works great for this - good balance between cost, speed, and quality. 

## Getting Started

install everything:

```bash
npm run install:all
```

copy the env file:

```bash
copy .env.example .env
```

start MongoDB and Qdrant:

You can use MongoDB Atlas and Qdrant cloud for production. for local dev:

```bash
docker compose up -d
```

run it:

```bash
npm run dev
```

Frontend: `http://localhost:5173`  
Backend: `http://localhost:8080`

## Environment Variables

```bash
LLM_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2-5-flash
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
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

you need a YouTube API key and Apify token to pull video data from the providers.

## API Endpoints

ingest two videos:

```http
POST /api/videos/ingest
Content-Type: application/json

{
  "youtubeUrl": "https://www.youtube.com/watch?v=...",
  "instagramUrl": "https://www.instagram.com/reel/..."
}
```

ask a question:

```http
POST /api/chat/stream
Content-Type: application/json

{
  "runId": "your-run-id",
  "question": "Why did A do better than B?"
}
```

## Running Tests

```bash
npm --prefix backend test
npm --prefix backend run check
npm --prefix frontend run build
```

or just:

```bash
npm run test
npm run check
```

## Bugs I hit and fixed

### Gemini API 404 Error

ok so i was getting this error when trying to ask questions:
```
Gemini request failed (404): models/gemini-1.5-flash is not found for API version v1beta
```

the issue was that gemini-1.5-flash isnt supported anymore or i didnt have access to it. the fix was super simple - just updated the default model to `gemini-2-5-flash` in `backend/src/config/env.js`. also changed the default LLM_PROVIDER back to gemini instead of deepseek. then i had to fix the streaming response parser cuz the way i was extracting tokens from Gemini's SSE stream was broken.

**lesson:** always check the docs for API changes. Google retiring models without warning is annoying lol.

### ChatMessage NaN Error

another annoying one - when i was asking questions i got:
```
ChatMessage validation failed: content: Path `content` is required.
```

this happened because the `answer` variable was coming back empty or undefined from the Gemini stream. i was parsing the SSE wrong. the fix was rewriting the `streamGemini` function to properly handle line-by-line parsing instead of splitting by `\n\n`. also had to fix the token extraction from the response payload.

also during ingestion i was getting NaN values stored in MongoDB for metrics. turned out i wasnt cleaning the numbers properly - some provider APIs return strings instead of numbers or sometimes null. added proper `safeNumber()` utility to convert everything to actual numbers or 0 if missing.

**lesson:** always validate and sanitize API responses. never trust external data lol.

## Demo Stuff

check [docs/loom-demo-script.md](docs/loom-demo-script.md) for how to record the demo.

show off:

- real URLs
- ingest working
- side-by-side metrics
- engagement rates
- transcript quality warnings
- streaming chat
- citations
- memory working across questions
- cache hits on repeated videos
- the scaling/cost explanation

before you send it anywhere read [docs/submission-checklist.md](docs/submission-checklist.md).

## Known Issues

Instagram data is iffy - depends on what Apify gives us. if theres no transcript it uses captions instead and tells you.

YouTube captions arent always available. if theyre missing we fall back to title + description and log a warning.

local embeddings are free but theyre not as good as real semantic models like BGE or OpenAI. fine for a free demo but production should upgrade.

rate limiter is just in memory rn. locally its fine but for production move it to Redis or the API gateway.

cache works but its pretty basic. production should cache the raw provider responses, transcripts, audio files, and embedding metadata.

didnt record the loom or push to GitHub from this machine lol. but the script and checklist are in the docs folder.
