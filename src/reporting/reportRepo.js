import { query } from '../repositories/db.js';
import { uuid } from '../utils/crypto.js';

export const reportRepo = {
  async insert({ reportDate, period, metrics, summary, fullText }) {
    const res = await query(
      `INSERT INTO daily_reports (id, report_date, period, metrics_json, summary, full_text)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id`,
      [uuid(), reportDate, period, JSON.stringify(metrics || {}), summary, fullText],
    );
    return res.rows[0].id;
  },

  async setDelivery(id, delivery) {
    await query(
      'UPDATE daily_reports SET delivery_json = $2, delivered_at = NOW() WHERE id = $1',
      [id, JSON.stringify(delivery || {})],
    );
  },
};
