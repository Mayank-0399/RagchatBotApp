import cors from 'cors';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { connectMongo } from './db/mongo.js';
import chatRoutes from './routes/chatRoutes.js';
import videoRoutes from './routes/videoRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDist = path.join(__dirname, '../../frontend/dist');

const app = express();

app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '2mb' }));
app.use(express.static(frontendDist));

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'creator-rag-backend' });
});

app.use('/api/videos', videoRoutes);
app.use('/api/chat', chatRoutes);

app.use((_req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

await connectMongo();

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});
