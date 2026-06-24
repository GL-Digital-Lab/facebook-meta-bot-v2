import { auditRepo } from '../repositories/auditRepo.js';
import { logger } from '../config/logger.js';

async function write(level, eventName, meta) {
  try {
    await auditRepo.insert(level, eventName, sanitize(meta));
  } catch (err) {
    logger.error({ err, eventName }, 'Echec ecriture audit_logs');
  }
}

function sanitize(meta) {
  if (!meta) return {};
  try {
    return JSON.parse(JSON.stringify(meta));
  } catch {
    return { note: 'unserializable meta' };
  }
}

function compact(event) {
  if (!event) return null;
  return {
    requestId: event.requestId,
    channel: event.channel,
    eventType: event.eventType,
    pageId: event.pageId,
    threadId: event.threadId,
    sourceObjectId: event.sourceObjectId,
  };
}

export const auditService = {
  async info(eventName, event) {
    logger.info({ eventName, channel: event?.channel }, eventName);
    await write('info', eventName, { event: compact(event) });
  },
  async policy(event, policy) {
    logger.info(
      { eventName: 'policy', allow: policy.allowAutoReply, reason: policy.reason },
      'policy evaluated',
    );
    await write('info', 'policy_evaluated', { event: compact(event), policy });
  },
  async outbound(event, outbound, sendResult) {
    logger.info(
      { eventName: 'outbound', channel: event?.channel, success: sendResult?.success },
      'outbound sent',
    );
    await write('info', 'outbound_sent', {
      event: compact(event),
      outbound: { text: outbound?.text, metadata: outbound?.metadata },
      providerMessageId: sendResult?.providerMessageId,
    });
  },
  async error(eventName, meta) {
    logger.error({ eventName, ...meta }, eventName);
    await write('error', eventName, meta);
  },
};
