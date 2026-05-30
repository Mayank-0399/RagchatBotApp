import crypto from 'crypto';

export function makeRunId() {
  return crypto.randomBytes(8).toString('hex');
}

export function stableId(...parts) {
  return crypto.createHash('sha1').update(parts.join(':')).digest('hex');
}
