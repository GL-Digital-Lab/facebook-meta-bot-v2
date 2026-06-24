import { query } from './db.js';
import { uuid } from '../utils/crypto.js';

export const outboundMessagesRepo = {
  async insert({ conversationId, channel, providerMessageId, text, status, responseJson }) {
    const res = await query(
      `INSERT INTO outbound_messages
         (id, conversation_id, channel, provider_message_id, text, status, response_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id`,
      [
        uuid(),
        conversationId,
        channel,
        providerMessageId || null,
        text,
        status,
        JSON.stringify(responseJson || {}),
      ],
    );
    return res.rows[0].id;
  },

  async recentByConversation(conversationId, limit = 20) {
    const res = await query(
      `SELECT channel, text, status, created_at
         FROM outbound_messages
        WHERE conversation_id = $1
        ORDER BY created_at DESC
        LIMIT $2`,
      [conversationId, limit],
    );
    return res.rows;
  },
};
