import crypto from 'node:crypto';

export function normalizeMetaPayload(payload, requestId) {
  const output = [];

  for (const entry of payload.entry || []) {
    const pageId = entry.id;
    const eventTime = entry.time;

    for (const messagingEvent of entry.messaging || []) {
      if (messagingEvent.message || messagingEvent.postback) {
        output.push(normalizeMessengerEvent(pageId, eventTime, messagingEvent, requestId));
      }
    }

    for (const change of entry.changes || []) {
      const normalized = normalizePageChange(pageId, eventTime, change, requestId);
      if (normalized) output.push(normalized);
    }
  }

  return output;
}

function normalizeMessengerEvent(pageId, eventTime, event, requestId) {
  const message = event.message || {};
  const postback = event.postback || {};

  return {
    requestId,
    provider: 'meta',
    channel: 'messenger',
    eventType: message.mid ? 'messenger.message' : 'messenger.postback',
    pageId,
    userId: event.sender?.id || null,
    pageScopedUserId: event.sender?.id || null,
    threadId: `messenger:${pageId}:${event.sender?.id || 'unknown'}`,
    sourceObjectId: message.mid || postback.mid || crypto.randomUUID(),
    text: message.text || postback.payload || '',
    attachments: message.attachments || [],
    isEcho: Boolean(message.is_echo),
    eventTime,
    raw: event,
  };
}

function normalizePageChange(pageId, eventTime, change, requestId) {
  if (change.field !== 'feed') return null;
  const value = change.value || {};
  if (value.item !== 'comment') return null;

  return {
    requestId,
    provider: 'meta',
    channel: 'facebook_comment',
    eventType: 'facebook.comment',
    pageId,
    userId: value.from?.id || null,
    threadId: `facebook_comment:${pageId}:${value.post_id || 'unknown'}`,
    sourceObjectId: value.comment_id || crypto.randomUUID(),
    parentObjectId: value.post_id || null,
    text: value.message || '',
    commentVerb: value.verb || null,
    isEcho: false,
    eventTime,
    raw: change,
  };
}
