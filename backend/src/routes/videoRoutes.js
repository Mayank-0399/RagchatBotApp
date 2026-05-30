import { Router } from 'express';
import { z } from 'zod';
import { ingestPair } from '../services/ingestionService.js';
import { Video } from '../models/Video.js';

const router = Router();

const ingestSchema = z.object({
  youtubeUrl: z.string().url(),
  instagramUrl: z.string().url()
});

router.post('/ingest', async (req, res) => {
  try {
    const input = ingestSchema.parse(req.body);
    const result = await ingestPair(input);
    res.status(201).json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

router.get('/:runId', async (req, res) => {
  const videos = await Video.find({ runId: req.params.runId }).sort({ videoId: 1 });
  res.json({ runId: req.params.runId, videos });
});

export default router;
