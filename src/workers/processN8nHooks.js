import { queue, JOBS } from '../services/queue.js';
import { emitInternalRoutine } from '../services/n8nClient.js';
import { logger } from '../config/logger.js';

queue.process(JOBS.N8N_HOOK, 5, async (job) => {
  const { eventName, payload } = job.data;
  await emitInternalRoutine(eventName, payload);
  return { ok: true };
});

logger.info('Worker processN8nHooks pret');

async function shutdown() {
  await queue.close();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
