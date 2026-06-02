import React, { useMemo, useState } from 'react';
import { Send, Video, Zap } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

const starterQuestions = [
  'Why did Video A get more engagement than Video B?',
  "What's the engagement rate of each?",
  'Compare the hooks in the first 5 seconds.',
  "Who's the creator of Video B and what's their follower count?",
  'Suggest improvements for B based on what worked in A.'
];

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{value ?? 'unknown'}</strong>
    </div>
  );
}

function VideoCard({ video }) {
  if (!video) {
    return (
      <section className="video-card empty">
        <Video size={22} />
        <p>Ingest a YouTube URL and an Instagram Reel URL to load dynamic metadata.</p>
      </section>
    );
  }

  return (
    <section className="video-card">
      <div className="card-head">
        <span>Video {video.videoId}</span>
        <strong>{video.platform}</strong>
      </div>
      <h2>{video.title || video.url}</h2>
      <p>{video.creator || 'Unknown creator'}</p>
      <div className="stats">
        <Stat label="Views" value={video.metrics?.views?.toLocaleString()} />
        <Stat label="Likes" value={video.metrics?.likes?.toLocaleString()} />
        <Stat label="Comments" value={video.metrics?.comments?.toLocaleString()} />
        <Stat label="ER" value={`${video.metrics?.engagementRate ?? 0}%`} />
        <Stat label="Followers" value={video.followerCount?.toLocaleString()} />
        <Stat label="Duration" value={`${video.durationSeconds || 0}s`} />
      </div>
      <div className="tags">{(video.hashtags || []).slice(0, 8).map((tag) => <span key={tag}>{tag}</span>)}</div>
      <div className="source-note">
        <span>Transcript: {video.transcriptSource || 'unknown'}</span>
        {!!video.ingestionWarnings?.length && <small>{video.ingestionWarnings[0]}</small>}
      </div>
    </section>
  );
}

function App() {
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [runId, setRunId] = useState('');
  const [videos, setVideos] = useState([]);
  const [messages, setMessages] = useState([]);
  const [cache, setCache] = useState(null);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const canChat = useMemo(() => runId && !busy, [runId, busy]);

  async function ingest() {
    setBusy(true);
    setMessages([]);
    try {
      const res = await fetch(`${API_URL}/api/videos/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ youtubeUrl, instagramUrl })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ingestion failed');
      setRunId(data.runId);
      setVideos(data.videos);
      setCache(data.cache);
    } catch (error) {
      setMessages([{ role: 'assistant', content: error.message }]);
    } finally {
      setBusy(false);
    }
  }

  async function ask(nextQuestion = question) {
    if (!nextQuestion.trim() || !canChat) return;
    const userMessage = { role: 'user', content: nextQuestion };
    const assistantMessage = { role: 'assistant', content: '', citations: [] };
    setMessages((items) => [...items, userMessage, assistantMessage]);
    setQuestion('');
    setBusy(true);

    const res = await fetch(`${API_URL}/api/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ runId, question: nextQuestion })
    });

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';
      for (const event of events) {
        if (event.startsWith('data:')) {
          const payload = JSON.parse(event.replace('data:', '').trim());
          setMessages((items) => {
            const copy = [...items];
            copy[copy.length - 1] = { ...copy[copy.length - 1], content: copy[copy.length - 1].content + payload.token };
            return copy;
          });
        }
        if (event.startsWith('event: error')) {
          const payload = JSON.parse(event.split('data:')[1].trim());
          setMessages((items) => {
            const copy = [...items];
            copy[copy.length - 1] = { ...copy[copy.length - 1], content: payload.error };
            return copy;
          });
        }
        if (event.startsWith('event: done')) {
          const payload = JSON.parse(event.split('data:')[1].trim());
          setMessages((items) => {
            const copy = [...items];
            copy[copy.length - 1] = { ...copy[copy.length - 1], citations: payload.citations };
            return copy;
          });
        }
      }
    }

    setBusy(false);
  }

  return (
    <main>
      <section className="topbar">
        <div>
          <h1>Creator RAG Comparator</h1>
          <p>Dynamic ingestion, vector search, streaming answers, and memory for creator performance analysis.</p>
        </div>
        <button onClick={ingest} disabled={busy || !youtubeUrl || !instagramUrl}>
          <Zap size={18} />
          {busy ? 'Working' : 'Ingest'}
        </button>
      </section>

      <section className="inputs">
        <input value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="YouTube video URL" />
        <input value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="Instagram Reel URL" />
      </section>
      {cache && (
        <div className="cache-line">
          Cache: YouTube {cache.youtube ? 'hit' : 'miss'} · Instagram {cache.instagram ? 'hit' : 'miss'}
        </div>
      )}

      <section className="workspace">
        <div className="videos">
          <VideoCard video={videos[0]} />
          <VideoCard video={videos[1]} />
        </div>

        <section className="chat">
          <div className="suggestions">
            {starterQuestions.map((item) => (
              <button key={item} onClick={() => ask(item)} disabled={!canChat}>
                {item}
              </button>
            ))}
          </div>
          <div className="messages">
            {messages.map((message, index) => (
              <article key={`${message.role}-${index}`} className={message.role}>
                <p>{message.content}</p>
                {!!message.citations?.length && (
                  <small>{message.citations.slice(0, 6).map((c) => c.source).join(', ')}</small>
                )}
              </article>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about engagement, hooks, creators, or improvements" />
            <button disabled={!canChat || !question.trim()} aria-label="Send question">
              <Send size={18} />
            </button>
          </form>
        </section>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
