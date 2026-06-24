import { inboundEventsRepo } from '../repositories/inboundEventsRepo.js';
import { conversationsRepo } from '../repositories/conversationsRepo.js';
import { outboundMessagesRepo } from '../repositories/outboundMessagesRepo.js';
import { auditService } from './auditService.js';
import { evaluatePolicies } from './policyEngine.js';
import { buildAiContext, generateAiReply, postProcessAiReply } from './aiReply.js';
import { sendMessengerMessage } from './messengerClient.js';
import { replyToFacebookComment } from './facebookCommentClient.js';
import { emitInternalRoutine } from './n8nClient.js';
import { retryService } from './retryService.js';

export async function processUnifiedEvent(event) {
  if (!event) return;

  if (await inboundEventsRepo.isDuplicate(event)) {
    await auditService.info('duplicate_event', event);
    return;
  }

  const inserted = await inboundEventsRepo.insertNormalized(event);
  if (!inserted) {
    await auditService.info('duplicate_event_race', event);
    return;
  }

  if (event.channel === 'messenger' && event.isEcho) {
    await auditService.info('ignored_echo', event);
    return;
  }

  const conversation = await conversationsRepo.loadOrCreate(event);
  await conversationsRepo.touchInbound(conversation.id, event.eventTime);

  const policy = await evaluatePolicies(event, conversation);
  await auditService.policy(event, policy);

  if (!policy.allowAutoReply) {
    await handleDeniedPolicy(event, policy);
    return;
  }

  const ctx = await buildAiContext(event, conversation);
  const draft = await generateAiReply(ctx);
  const outbound = await postProcessAiReply(draft, event);

  const sendResult = event.channel === 'messenger'
    ? await sendMessengerMessage({ recipientPsid: event.pageScopedUserId, text: outbound.text })
    : await replyToFacebookComment({ commentId: event.sourceObjectId, text: outbound.text });

  if (!sendResult.success) {
    await outboundMessagesRepo.insert({
      conversationId: conversation.id,
      channel: event.channel,
      text: outbound.text,
      status: 'failed',
      responseJson: sendResult.raw,
    });
    await retryService.schedule(event, outbound, sendResult);
    await emitInternalRoutine('meta.send.failed', { event: compact(event), outbound, sendResult });
    return;
  }

  await outboundMessagesRepo.insert({
    conversationId: conversation.id,
    channel: event.channel,
    providerMessageId: sendResult.providerMessageId,
    text: outbound.text,
    status: 'sent',
    responseJson: sendResult.raw,
  });
  await conversationsRepo.saveOutbound(conversation.id);
  await auditService.outbound(event, outbound, sendResult);
  await emitInternalRoutine('meta.message.processed', {
    event: compact(event),
    outbound: { text: outbound.text },
    providerMessageId: sendResult.providerMessageId,
  });
}

async function handleDeniedPolicy(event, policy) {
  if (policy.reason === 'outside_messenger_window') {
    await emitInternalRoutine('meta.needs-human-followup', { event: compact(event), policy });
    return;
  }
  if (policy.reason === 'human_takeover') {
    await emitInternalRoutine('meta.human-takeover-active', { event: compact(event), policy });
    return;
  }
  await emitInternalRoutine('meta.event.skipped', { event: compact(event), policy });
}

function compact(event) {
  return {
    requestId: event.requestId,
    channel: event.channel,
    eventType: event.eventType,
    pageId: event.pageId,
    threadId: event.threadId,
    sourceObjectId: event.sourceObjectId,
    userId: event.userId,
  };
}
