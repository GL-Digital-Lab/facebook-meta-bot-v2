import { queue } from '../services/queue.js';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { collectInsights } from '../reporting/metaInsightsClient.js';
import { buildReport } from '../reporting/reportBuilder.js';
import { reportRepo } from '../reporting/reportRepo.js';
import { deliverReport } from '../reporting/reportDelivery.js';

const JOB = 'meta.daily.report';

queue.process(JOB, 1, async () => {
  logger.info('Generation du rapport quotidien...');

  const insights = await collectInsights();
  const report = await buildReport(insights);
  const reportDate = new Date().toISOString().slice(0, 10);

  const id = await reportRepo.insert({
    reportDate,
    period: config.report.period,
    metrics: insights,
    summary: report.summary,
    fullText: report.full,
  });

  const delivery = await deliverReport(report, id);
  await reportRepo.setDelivery(id, delivery);

  logger.info({ id, whatsappSent: delivery.whatsapp?.sent }, 'Rapport quotidien genere et diffuse');
  return { id, delivery };
});

// Cron repetable Bull. On purge l'ancien planning AVANT de reenregistrer :
// sinon un changement de DAILY_REPORT_CRON laisserait l'ancien actif (doublons).
async function registerSchedule() {
  const existing = await queue.getRepeatableJobs();
  for (const r of existing) {
    if (r.name === JOB) await queue.removeRepeatableByKey(r.key);
  }
  await queue.add(JOB, {}, {
    repeat: { cron: config.report.cron, tz: config.timezone },
    removeOnComplete: true,
    removeOnFail: 50,
  });
  const count = (await queue.getRepeatableJobs()).filter((r) => r.name === JOB).length;
  logger.info(
    { cron: config.report.cron, tz: config.timezone, scheduled: count },
    'Planning rapport quotidien enregistre',
  );
}

registerSchedule().catch((err) => logger.error({ err }, 'Echec enregistrement planning rapport'));

logger.info('Worker dailyReport pret');

async function shutdown() {
  await queue.close();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
