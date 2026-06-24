import { query } from '../repositories/db.js';
import { queue } from '../services/queue.js';
import { config } from '../config/env.js';
import { pagesRepo } from '../repositories/pagesRepo.js';
import { metricsHistoryRepo } from '../repositories/metricsHistoryRepo.js';

const n = (v) => Number(v) || 0;

// Resout un identifiant de page (UUID) en fb_page_id pour filtrer les stats bot.
// 'all' / absent => pas de filtre (recap global).
async function resolvePage(pageId) {
  if (!pageId || pageId === 'all') return { uuid: null, fbPageId: null };
  const p = await pagesRepo.getPublic(pageId);
  return { uuid: pageId, fbPageId: p?.fbPageId || '__none__', name: p?.name };
}

export async function getDashboardData({ pageId } = {}) {
  const { uuid, fbPageId } = await resolvePage(pageId);
  const pageFilter = fbPageId ? 'AND page_id = $1' : '';
  const params = fbPageId ? [fbPageId] : [];

  const [inbound, outbound, conv, byChannel, reports, events, queueCounts, analytics] =
    await Promise.all([
      query(
        `SELECT
            COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '24 hours') AS h24,
            COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '1 hour')  AS h1,
            COUNT(*) AS total
          FROM inbound_events WHERE TRUE ${pageFilter}`,
        params,
      ),
      query(
        `SELECT
            COUNT(*) FILTER (WHERE om.status='sent'       AND om.created_at > NOW() - INTERVAL '24 hours') AS sent,
            COUNT(*) FILTER (WHERE om.status='sent_retry' AND om.created_at > NOW() - INTERVAL '24 hours') AS sent_retry,
            COUNT(*) FILTER (WHERE om.status='failed'     AND om.created_at > NOW() - INTERVAL '24 hours') AS failed
          FROM outbound_messages om
          ${fbPageId ? 'JOIN conversations c ON c.id = om.conversation_id AND c.page_id = $1' : ''}`,
        params,
      ),
      query(
        `SELECT
            COUNT(*) AS total,
            COUNT(*) FILTER (WHERE human_takeover_active) AS human,
            COUNT(*) FILTER (WHERE last_user_inbound_at > NOW() - INTERVAL '24 hours') AS active
          FROM conversations WHERE TRUE ${pageFilter}`,
        params,
      ),
      query(
        `SELECT channel, COUNT(*) AS c
          FROM inbound_events
          WHERE created_at > NOW() - INTERVAL '24 hours' ${pageFilter}
          GROUP BY channel`,
        params,
      ),
      query(
        `SELECT report_date, summary, delivered_at
          FROM daily_reports ORDER BY created_at DESC LIMIT 7`,
      ),
      query(
        `SELECT event_name, level, created_at
          FROM audit_logs ORDER BY created_at DESC LIMIT 20`,
      ),
      queue.getJobCounts().catch(() => null),
      uuid ? metricsHistoryRepo.latestForPage(uuid) : metricsHistoryRepo.latestAggregated(),
    ]);

  const i = inbound.rows[0];
  const o = outbound.rows[0];
  const c = conv.rows[0];
  const recv = n(i.h24);
  const sent = n(o.sent) + n(o.sent_retry);

  const page = {};
  const ads = {};
  for (const row of analytics) {
    if (row.source === 'page') page[row.metric] = n(row.value);
    else if (row.source === 'ads') ads[row.metric] = n(row.value);
  }

  return {
    meta: { generatedAt: new Date().toISOString(), refreshMs: config.dashboard.refreshMs, scope: pageId || 'all' },
    bot: {
      inbound: { h1: n(i.h1), h24: n(i.h24), total: n(i.total) },
      outbound: { sent: n(o.sent), sentRetry: n(o.sent_retry), failed: n(o.failed) },
      autoReplyRate: recv > 0 ? Math.round((sent / recv) * 100) : 0,
      byChannel: byChannel.rows.map((r) => ({ channel: r.channel, n: n(r.c) })),
    },
    conversations: { total: n(c.total), human: n(c.human), active24h: n(c.active) },
    queue: queueCounts || { waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0 },
    analytics: { page, ads, hasData: analytics.length > 0 },
    reports: reports.rows.map((r) => ({ date: r.report_date, summary: r.summary, delivered: r.delivered_at })),
    events: events.rows.map((r) => ({ name: r.event_name, level: r.level, at: r.created_at })),
  };
}

// Series temporelles pour les courbes. metrics = liste de noms.
export async function getTimeseries({ pageId, metrics, days = 14 }) {
  const list = Array.isArray(metrics) ? metrics : String(metrics || '').split(',').filter(Boolean);
  const out = {};
  const aggregated = !pageId || pageId === 'all';
  for (const metric of list) {
    out[metric] = aggregated
      ? await metricsHistoryRepo.aggregatedTimeseries(metric, days)
      : await metricsHistoryRepo.timeseries(pageId, metric, days);
  }
  return { scope: pageId || 'all', days, series: out };
}
