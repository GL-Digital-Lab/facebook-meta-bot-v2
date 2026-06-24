import { query } from './db.js';

export const metricsHistoryRepo = {
  // Insere les echantillons dates. ON CONFLICT DO NOTHING : reinserer la meme
  // serie (backfill) ne cree pas de doublons.
  async insertSamples(pageId, samples) {
    let inserted = 0;
    for (const s of samples) {
      const ts = s.end_time ? new Date(s.end_time) : new Date();
      if (Number.isNaN(ts.getTime())) continue;
      const res = await query(
        `INSERT INTO metric_samples (page_id, source, metric, value, captured_at)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (page_id, source, metric, captured_at) DO NOTHING`,
        [pageId, s.source, s.metric, s.value, ts],
      );
      inserted += res.rowCount;
    }
    return inserted;
  },

  async timeseries(pageId, metric, days = 14) {
    const res = await query(
      `SELECT captured_at AS t, value AS v
         FROM metric_samples
        WHERE page_id = $1 AND metric = $2
          AND captured_at > NOW() - ($3 || ' days')::interval
        ORDER BY captured_at`,
      [pageId, metric, String(days)],
    );
    return res.rows.map((r) => ({ t: r.t, v: Number(r.v) }));
  },

  // Recap : somme des pages, bucketisee par jour.
  async aggregatedTimeseries(metric, days = 14) {
    const res = await query(
      `SELECT date_trunc('day', captured_at) AS t, SUM(value) AS v
         FROM metric_samples
        WHERE metric = $1
          AND captured_at > NOW() - ($2 || ' days')::interval
        GROUP BY 1 ORDER BY 1`,
      [metric, String(days)],
    );
    return res.rows.map((r) => ({ t: r.t, v: Number(r.v) }));
  },

  // Derniere valeur connue par metric pour une page.
  async latestForPage(pageId) {
    const res = await query(
      `SELECT DISTINCT ON (source, metric) source, metric, value, captured_at
         FROM metric_samples
        WHERE page_id = $1
        ORDER BY source, metric, captured_at DESC`,
      [pageId],
    );
    return res.rows;
  },

  // Derniere valeur par metric, sommee sur toutes les pages (recap).
  async latestAggregated() {
    const res = await query(
      `SELECT source, metric, SUM(v) AS value FROM (
         SELECT DISTINCT ON (page_id, source, metric) page_id, source, metric, value AS v
           FROM metric_samples
          ORDER BY page_id, source, metric, captured_at DESC
       ) t
       GROUP BY source, metric`,
    );
    return res.rows;
  },
};
