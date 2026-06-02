# Submission Checklist

Before sending the final link:

- Add real `.env` values locally.
- Start MongoDB and Qdrant with `docker compose up -d`.
- Run `npm run install:all`.
- Run `npm --prefix backend test`.
- Run `npm --prefix backend run check`.
- Run `npm --prefix frontend run build`.
- Run `npm run dev`.
- Test with one real YouTube URL and one real Instagram Reel URL.
- Record the Loom using `docs/loom-demo-script.md`.
- Push the repo to GitHub.

Suggested commit flow:

```bash
git add .
git commit -m "Initialize MERN RAG scaffold"
git commit -m "Add provider fallbacks and DeepSeek config"
git commit -m "Improve RAG quality and citations"
git commit -m "Add cache, limits, and usage logging"
git commit -m "Document demo and scale plan"
```
