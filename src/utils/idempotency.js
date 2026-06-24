import { sha256Hex } from './crypto.js';

export function buildIdempotencyKey(event) {
  return sha256Hex(
    [
      event.provider,
      event.channel,
      event.pageId,
      event.sourceObjectId,
      event.eventType,
    ].join('|'),
  );
}
