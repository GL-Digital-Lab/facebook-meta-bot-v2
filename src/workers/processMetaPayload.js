import { queue, JOBS } from '../services/queue.js';
import { normalizeMetaPayload } from '../services/normalizer.js';
import { processUnifiedEvent } from '../services/processUnifiedEvent.js';
import { logger } from '../config/logger.js';

queue.process(JOBS.INCOMING_RAW, 5, async (job) => {
  const { payload, requestId } = job.data;
  const events = normalizeMetaPayload(payload, requestId);

  for (const event of events) {
    try {
      await processUnifiedEvent(event);
    } catch (err) {
      logger.error(
        { err, requestId, sourceObjectId: event?.sourceObjectId },
        'Echec traitement evenement unifie',
      );
      throw err;
    }
  }

  return { processed: events.length };
});

logger.info('Worker processMetaPayload pret');

async function shutdown() {
  await queue.close();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
