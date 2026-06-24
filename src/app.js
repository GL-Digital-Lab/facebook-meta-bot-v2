import express from 'express';
import { config, assertCriticalConfig } from './config/env.js';
import { logger } from './config/logger.js';
import { withRequestId } from './middleware/requestId.js';
import { rawJson } from './middleware/rawBody.js';
import { metaWebhookRouter } from './routes/metaWebhook.js';
import { healthRouter } from './routes/health.js';
import { internalHooksRouter } from './routes/internalHooks.js';

const app = express();
app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');

app.use(withRequestId);

app.use('/webhooks/meta', rawJson, metaWebhookRouter);
app.use('/internal', internalHooksRouter);
app.use('/health', healthRouter);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  logger.error({ err, requestId: req.requestId }, 'Erreur non geree');
  if (res.headersSent) return next(err);
  return res.status(err.status || 500).json({ error: 'internal_error', requestId: req.requestId });
});

const server = app.listen(config.port, () => {
  assertCriticalConfig(logger);
  logger.info({ port: config.port, env: config.env }, 'facebook-meta-bot demarre');
});

function shutdown(signal) {
  logger.info({ signal }, 'Arret en cours...');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
