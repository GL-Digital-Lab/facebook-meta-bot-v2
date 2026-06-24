import { queue } from '../services/queue.js';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { pagesRepo } from '../repositories/pagesRepo.js';
import { collectPageBundle } from '../reporting/metaInsightsClient.js';
import { metricsHistoryRepo } from '../repositories/metricsHistoryRepo.js';

const JOB = 'meta.metrics.sample';

queue.process(JOB, 1, async () => {
  const pages = await pagesRepo.listEnabledWithSecrets();
  let total = 0;

  const results = await Promise.allSettled(
    pages.map(async (p) => {
      const bundle = await collectPageBundle(p);
      const n = await metricsHistoryRepo.insertSamples(p.id, bundle.samples);
      if (bundle.errors.length) {
        logger.warn({ page: p.name, errors: bundle.errors.length }, 'Echantillonnage partiel (page)');
      }
      return n;
    }),
  );
  for (const r of results) if (r.status === 'fulfilled') total += r.value;

  logger.info({ pages: pages.length, inserted: total }, 'Echantillonnage metriques termine');
  return { pages: pages.length, inserted: total };
});

// Cron repetable Bull, meme garde anti-derive que dailyReport.
async function registerSchedule() {
  const existing = await queue.getRepeatableJobs();
  for (const r of existing) {
    if (r.name === JOB) await queue.removeRepeatableByKey(r.key);
  }
  await queue.add(JOB, {}, {
    repeat: { cron: config.sampler.cron, tz: config.timezone },
    removeOnComplete: true,
    removeOnFail: 50,
  });
  const count = (await queue.getRepeatableJobs()).filter((r) => r.name === JOB).length;
  logger.info({ cron: config.sampler.cron, scheduled: count }, 'Planning echantillonnage enregistre');
}

registerSchedule().catch((err) => logger.error({ err }, 'Echec planning echantillonnage'));

logger.info('Worker metricsSampler pret');

async function shutdown() {
  await queue.close();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
