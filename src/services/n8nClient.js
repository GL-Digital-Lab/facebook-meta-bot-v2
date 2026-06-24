import axios from 'axios';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';

export async function emitInternalRoutine(eventName, payload) {
  if (!config.enableN8nRoutines) return;
  if (!config.n8nInternalWebhookUrl) {
    logger.warn({ eventName }, 'ENABLE_N8N_ROUTINES actif mais N8N_INTERNAL_WEBHOOK_URL non defini');
    return;
  }

  try {
    await axios.post(
      config.n8nInternalWebhookUrl,
      { eventName, payload, emittedAt: new Date().toISOString() },
      {
        headers: { 'x-internal-hook-secret': config.internalHookSecret },
        timeout: 10000,
      },
    );
  } catch (err) {
    logger.warn({ err: err.message, eventName }, 'Echec emission routine n8n (non bloquant)');
  }
}
