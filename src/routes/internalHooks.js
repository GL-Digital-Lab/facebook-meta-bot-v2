import express from 'express';
import { config } from '../config/env.js';
import { conversationsRepo } from '../repositories/conversationsRepo.js';
import { auditService } from '../services/auditService.js';
import { ipAllowlist } from '../middleware/ipAllowlist.js';

export const internalHooksRouter = express.Router();

internalHooksRouter.use(express.json({ limit: '1mb' }));
internalHooksRouter.use(ipAllowlist);

internalHooksRouter.use((req, res, next) => {
  const secret = req.get('x-internal-hook-secret');
  if (!config.internalHookSecret || secret !== config.internalHookSecret) {
    return res.sendStatus(401);
  }
  return next();
});

internalHooksRouter.post('/human-takeover', async (req, res) => {
  const { conversationId, active } = req.body || {};
  if (!conversationId) {
    return res.status(400).json({ error: 'conversationId requis' });
  }
  await conversationsRepo.setHumanTakeover(conversationId, active !== false);
  await auditService.info('human_takeover_set', { channel: 'internal', conversationId });
  return res.json({ ok: true });
});

export default internalHooksRouter;
