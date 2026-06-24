import { queue, JOBS } from '../services/queue.js';
import { sendMessengerMessage } from '../services/messengerClient.js';
import { replyToFacebookComment } from '../services/facebookCommentClient.js';
import { retryService } from '../services/retryService.js';
import { outboundMessagesRepo } from '../repositories/outboundMessagesRepo.js';
import { conversationsRepo } from '../repositories/conversationsRepo.js';
import { emitInternalRoutine } from '../services/n8nClient.js';
import { logger } from '../config/logger.js';

queue.process(JOBS.OUTBOUND_RETRY, 3, async (job) => {
  const { event, outbound } = job.data;

  const sendResult = event.channel === 'messenger'
    ? await sendMessengerMessage({ recipientPsid: event.pageScopedUserId, text: outbound.text })
    : await replyToFacebookComment({ commentId: event.sourceObjectId, text: outbound.text });

  const conversation = await conversationsRepo.loadOrCreate(event);

  if (sendResult.success) {
    await outboundMessagesRepo.insert({
      conversationId: conversation.id,
      channel: event.channel,
      providerMessageId: sendResult.providerMessageId,
      text: outbound.text,
      status: 'sent_retry',
      responseJson: sendResult.raw,
    });
    await conversationsRepo.saveOutbound(conversation.id);
    return { ok: true, attempt: outbound.attempts };
  }

  if (sendResult.retryable && (outbound.attempts || 0) < 5) {
    await retryService.schedule(event, outbound, sendResult);
  } else {
    await emitInternalRoutine('meta.send.permanently-failed', { event, outbound, sendResult });
  }
  return { ok: false, attempt: outbound.attempts };
});

logger.info('Worker processOutboundRetry pret');

async function shutdown() {
  await queue.close();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
