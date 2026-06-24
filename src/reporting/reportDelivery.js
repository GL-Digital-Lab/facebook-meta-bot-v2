import { sendReportSummary } from './whatsappClient.js';
import { emitInternalRoutine } from '../services/n8nClient.js';
import { config } from '../config/env.js';

export async function deliverReport(report, savedId) {
  // Canal principal : WhatsApp (resume concis via template approuve).
  const whatsapp = await sendReportSummary(report.summary);

  // Canal secondaire dormant : email delegue a n8n (qui possede emailSend).
  // Active uniquement si REPORT_EMAIL_ENABLED=true.
  if (config.reportEmail.enabled) {
    await emitInternalRoutine('meta.daily-report', {
      reportId: savedId,
      dateLabel: report.dateLabel,
      summary: report.summary,
      full: report.full,
      emailTo: config.reportEmail.to,
    });
  }

  return { whatsapp, emailEmitted: config.reportEmail.enabled };
}
