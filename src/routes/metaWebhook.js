import express from 'express';
import { verifyMetaSignature } from '../middleware/signature.js';
import { enqueueRawMetaPayload } from '../services/routingService.js';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';

export const metaWebhookRouter = express.Router();

metaWebhookRouter.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token && config.metaVerifyToken && token === config.metaVerifyToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

metaWebhookRouter.post('/', verifyMetaSignature, async (req, res, next) => {
  try {
    const payload = JSON.parse(req.body.toString('utf8'));

    await enqueueRawMetaPayload({
      requestId: req.requestId,
      receivedAt: new Date().toISOString(),
      ip: req.ip,
      headers: { 'x-hub-signature-256': req.get('x-hub-signature-256') },
      payload,
    });

    return res.sendStatus(200);
  } catch (error) {
    logger.error({ err: error, requestId: req.requestId }, 'Echec traitement webhook Meta');
    return next(error);
  }
});
