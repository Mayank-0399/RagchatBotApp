import crypto from 'crypto';

export function makeRunId() {
  return crypto.randomBytes(8).toString('hex');
}

export function stableId(...parts) {
  return crypto.createHash('sha1').update(parts.join(':')).digest('hex');
}

export function stableUuid(...parts) {
  const hex = stableId(...parts).slice(0, 32).split('');
  hex[12] = '5';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const value = hex.join('');
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}
