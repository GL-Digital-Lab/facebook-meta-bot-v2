import crypto from 'node:crypto';

export function hmacSha256Hex(secret, payload) {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export const uuid = () => crypto.randomUUID();
