const buckets = new Map();

function keyFor(req, name) {
  return `${name}:${req.ip || req.headers['x-forwarded-for'] || 'local'}`;
}

export function rateLimit({ name, limit, windowMs = 60000 }) {
  return (req, res, next) => {
    const now = Date.now();
    const key = keyFor(req, name);
    const bucket = buckets.get(key) || { resetAt: now + windowMs, count: 0 };

    if (now > bucket.resetAt) {
      bucket.resetAt = now + windowMs;
      bucket.count = 0;
    }

    bucket.count += 1;
    buckets.set(key, bucket);

    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(limit - bucket.count, 0)));

    if (bucket.count > limit) {
      res.status(429).json({ error: 'Too many requests. Try again in a minute.' });
      return;
    }

    next();
  };
}
