import { queue, JOBS } from './queue.js';

const DELAYS = [60_000, 300_000, 900_000, 3_600_000, 21_600_000];
const MAX_ATTEMPTS = 5;

export const retryService = {
  async schedule(event, outbound, sendResult) {
    if (!sendResult?.retryable) return;

    const attempts = outbound.attempts || 0;
    if (attempts >= MAX_ATTEMPTS) return;

    const delay = DELAYS[attempts] || DELAYS[DELAYS.length - 1];

    await queue.add(
      JOBS.OUTBOUND_RETRY,
      { event, outbound: { ...outbound, attempts: attempts + 1 } },
      { delay, attempts: 1, removeOnComplete: true, removeOnFail: false },
    );
  },
};
