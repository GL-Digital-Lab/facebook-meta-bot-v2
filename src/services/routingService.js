import { rawWebhookRepo } from '../repositories/inboundEventsRepo.js';
import { queue, JOBS } from './queue.js';

export async function enqueueRawMetaPayload(event) {
  await rawWebhookRepo.insertRaw(event);
  await queue.add(JOBS.INCOMING_RAW, event, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: true,
    removeOnFail: false,
  });
}
