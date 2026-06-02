import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { answerQuestion } from '../services/ragService.js';

const router = Router();

const chatSchema = z.object({
  runId: z.string().min(1),
  question: z.string().min(1)
});

router.post('/stream', rateLimit({ name: 'chat', limit: env.CHAT_RATE_LIMIT_PER_MINUTE }), async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  try {
    const result = await answerQuestion({
      ...parsed.data,
      onToken: (token) => res.write(`data: ${JSON.stringify({ token })}\n\n`)
    });
    res.write(`event: done\ndata: ${JSON.stringify({ citations: result.citations })}\n\n`);
  } catch (error) {
    res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
  } finally {
    res.end();
  }
});

export default router;
