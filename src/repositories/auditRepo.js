import { query } from './db.js';
import { uuid } from '../utils/crypto.js';

export const auditRepo = {
  async insert(level, eventName, meta) {
    await query(
      `INSERT INTO audit_logs (id, level, event_name, meta)
       VALUES ($1,$2,$3,$4)`,
      [uuid(), level, eventName, JSON.stringify(meta || {})],
    );
  },
};
