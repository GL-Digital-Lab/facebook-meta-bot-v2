import { query } from './db.js';
import { uuid } from '../utils/crypto.js';
import { hashPassword } from '../security/password.js';

export const usersRepo = {
  async count() {
    const r = await query('SELECT COUNT(*) AS c FROM dashboard_users');
    return Number(r.rows[0].c);
  },

  async findByEmail(email) {
    const r = await query('SELECT * FROM dashboard_users WHERE email = $1', [
      String(email).toLowerCase().trim(),
    ]);
    return r.rows[0] || null;
  },

  async create({ email, password, role = 'admin' }) {
    const r = await query(
      `INSERT INTO dashboard_users (id, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, email, role, created_at`,
      [uuid(), String(email).toLowerCase().trim(), hashPassword(password), role],
    );
    return r.rows[0] || null;
  },

  async listPublic() {
    const r = await query(
      'SELECT id, email, role, created_at FROM dashboard_users ORDER BY created_at',
    );
    return r.rows;
  },

  async remove(id) {
    await query('DELETE FROM dashboard_users WHERE id = $1', [id]);
  },
};
