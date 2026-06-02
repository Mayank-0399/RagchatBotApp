# Loom Demo Script

Use two real URLs: one YouTube video and one Instagram Reel.

Start by showing the `.env` keys are present locally without exposing the values. Then run MongoDB and Qdrant, start the app, and paste both URLs into the UI.

Demo flow:

1. Ingest both videos and point out the metadata cards.
2. Show views, likes, comments, engagement rate, creator, followers, hashtags, upload date, and duration.
3. Point out transcript source and warnings. If a provider fell back to caption text, say that honestly.
4. Ask: "What's the engagement rate of each?"
5. Ask: "Compare the hooks in the first 5 seconds."
6. Ask: "Why did Video A get more engagement than Video B?"
7. Ask a follow-up like: "Based on that, rewrite B's opening."
8. Show that the answer streams and includes citations.
9. Re-ingest the same URLs and show the cache hit line.

Cost/scaling explanation:

The cheapest reliable path is caching every unique video, embedding once, storing chunks in Qdrant, and using a low-cost chat model for normal creator questions. The expensive failure mode is re-downloading, re-transcribing, and re-embedding the same content. For 1000 creators/day, caching and background jobs matter more than tiny prompt tricks.

Be honest about the current tradeoff:

DeepSeek keeps chat cost low. Local embeddings keep the demo free, but production quality should move to BGE/E5 or another real semantic embedding model.
