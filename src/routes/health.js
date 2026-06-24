import express from 'express';
import { ping as dbPing } from '../repositories/db.js';
import { queue } from '../services/queue.js';

export const healthRouter = express.Router();

healthRouter.get('/', async (req, res) => {
  const checks = { db: false, redis: false };

  try {
    checks.db = await dbPing();
  } catch {
    checks.db = false;
  }

  try {
    const client = queue.client;
    checks.redis = (await client.ping()) === 'PONG';
  } catch {
    checks.redis = false;
  }

  const ok = checks.db && checks.redis;

  res.status(ok ? 200 : 503).json({
    ok,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    checks,
  });
});
