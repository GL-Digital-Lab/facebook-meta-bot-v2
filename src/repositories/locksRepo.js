import { pool } from './db.js';
import { sha256Hex } from '../utils/crypto.js';

function keyToInt(key) {
  return parseInt(sha256Hex(key).slice(0, 15), 16);
}

export const locksRepo = {
  async withLock(key, fn) {
    const lockId = keyToInt(key);
    const client = await pool.connect();
    try {
      await client.query('SELECT pg_advisory_lock($1)', [lockId]);
      return await fn(client);
    } finally {
      await client.query('SELECT pg_advisory_unlock($1)', [lockId]);
      client.release();
    }
  },
};
