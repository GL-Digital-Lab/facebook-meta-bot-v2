import { query } from './db.js';
import { uuid } from '../utils/crypto.js';
import { toIso } from '../utils/time.js';

export const conversationsRepo = {
  async loadOrCreate(event) {
    const existing = await query(
      'SELECT * FROM conversations WHERE thread_id = $1 LIMIT 1',
      [event.threadId],
    );
    if (existing.rowCount > 0) return mapRow(existing.rows[0]);

    const inserted = await query(
      `INSERT INTO conversations (id, thread_id, channel, page_id, user_id, status)
       VALUES ($1,$2,$3,$4,$5,'open')
       ON CONFLICT (thread_id) DO UPDATE SET updated_at = NOW()
       RETURNING *`,
      [uuid(), event.threadId, event.channel, event.pageId, event.userId || null],
    );
    return mapRow(inserted.rows[0]);
  },

  async touchInbound(conversationId, eventTime) {
    await query(
      `UPDATE conversations
          SET last_user_inbound_at = $2, updated_at = NOW()
        WHERE id = $1`,
      [conversationId, toIso(eventTime)],
    );
  },

  async saveOutbound(conversationId) {
    await query(
      `UPDATE conversations
          SET last_ai_reply_at = NOW(), updated_at = NOW()
        WHERE id = $1`,
      [conversationId],
    );
  },

  async setHumanTakeover(conversationId, active) {
    await query(
      'UPDATE conversations SET human_takeover_active = $2, updated_at = NOW() WHERE id = $1',
      [conversationId, Boolean(active)],
    );
  },
};

function mapRow(row) {
  return {
    id: row.id,
    threadId: row.thread_id,
    channel: row.channel,
    pageId: row.page_id,
    userId: row.user_id,
    humanTakeoverActive: row.human_takeover_active,
    status: row.status,
    lastUserInboundAt: row.last_user_inbound_at,
    lastAiReplyAt: row.last_ai_reply_at,
  };
}
