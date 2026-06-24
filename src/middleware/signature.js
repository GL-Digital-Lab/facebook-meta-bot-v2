import { config } from '../config/env.js';
import { hmacSha256Hex, safeEqual } from '../utils/crypto.js';

export function verifyMetaSignature(req, res, next) {
  const signature = req.get('x-hub-signature-256');
  const rawBody = req.body;

  if (!signature || !signature.startsWith('sha256=') || !Buffer.isBuffer(rawBody)) {
    return res.sendStatus(401);
  }

  if (!config.metaAppSecret) {
    return res.sendStatus(503);
  }

  const expected = `sha256=${hmacSha256Hex(config.metaAppSecret, rawBody)}`;

  if (!safeEqual(signature, expected)) {
    return res.sendStatus(401);
  }

  return next();
}
