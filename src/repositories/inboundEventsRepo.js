import { query } from './db.js';
import { uuid } from '../utils/crypto.js';
import { buildIdempotencyKey } from '../utils/idempotency.js';
import { toIso } from '../utils/time.js';

export const rawWebhookRepo = {
  async insertRaw(event) {
    await query(
      `INSERT INTO raw_webhook_events (id, request_id, received_at, ip, headers, payload)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        uuid(),
        event.requestId || null,
        toIso(event.receivedAt),
        event.ip || null,
        JSON.stringify(event.headers || {}),
        JSON.stringify(event.payload || {}),
      ],
    );
  },
};

export const inboundEventsRepo = {
  async isDuplicate(event) {
    const key = buildIdempotencyKey(event);
    const res = await query(
      'SELECT 1 FROM inbound_events WHERE idempotency_key = $1 LIMIT 1',
      [key],
    );
    return res.rowCount > 0;
  },

  async insertNormalized(event) {
    const key = buildIdempotencyKey(event);
    const res = await query(
      `INSERT INTO inbound_events
         (id, request_id, provider, channel, event_type, page_id, user_id, source_object_id, idempotency_key, payload_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [
        uuid(),
        event.requestId || null,
        event.provider || 'meta',
        event.channel,
        event.eventType,
        event.pageId,
        event.userId || null,
        event.sourceObjectId,
        key,
        JSON.stringify(event),
      ],
    );
    return res.rowCount > 0;
  },

  async recentByThread(threadId, limit = 20) {
    const res = await query(
      `SELECT channel, event_type, payload_json->>'text' AS text, created_at
         FROM inbound_events
        WHERE payload_json->>'threadId' = $1
        ORDER BY created_at DESC
        LIMIT $2`,
      [threadId, limit],
    );
    return res.rows;
  },
};
