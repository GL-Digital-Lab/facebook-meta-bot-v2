import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getDashboardData, getTimeseries } from './metricsRepo.js';
import { collectInsights } from '../reporting/metaInsightsClient.js';
import { pagesRepo } from '../repositories/pagesRepo.js';
import { authRouter } from './authRoutes.js';
import { configRouter } from './configRoutes.js';
import { requireAuth } from '../middleware/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Cooldown serveur (pas seulement UI) : evite de marteler l'API Graph.
let lastInsightsRefresh = 0;
let cachedInsights = null;

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/healthz', (req, res) => res.json({ ok: true, ts: new Date().toISOString() }));

  // Auth : /login public, /me protege (dans le routeur).
  app.use('/api/auth', authRouter);

  // Tout le reste de l'API exige un token valide.
  app.use('/api', requireAuth);

  app.use('/api/config', configRouter);

  app.get('/api/pages', async (req, res) => {
    res.json({ pages: await pagesRepo.listPublic() });
  });

  app.get('/api/metrics', async (req, res) => {
    try {
      res.json(await getDashboardData({ pageId: req.query.page }));
    } catch (err) {
      logger.error({ err }, 'Echec /api/metrics');
      res.status(500).json({ error: 'metrics_error', message: err.message });
    }
  });

  app.get('/api/timeseries', async (req, res) => {
    try {
      const days = Math.min(parseInt(req.query.days, 10) || 14, 90);
      res.json(await getTimeseries({ pageId: req.query.page, metrics: req.query.metrics, days }));
    } catch (err) {
      logger.error({ err }, 'Echec /api/timeseries');
      res.status(500).json({ error: 'timeseries_error', message: err.message });
    }
  });

  app.post('/api/refresh-insights', async (req, res) => {
    const now = Date.now();
    const remaining = config.dashboard.insightsCooldownMs - (now - lastInsightsRefresh);
    if (cachedInsights && remaining > 0) {
      return res.json({ cached: true, cooldownRemainingMs: remaining, insights: cachedInsights });
    }
    try {
      cachedInsights = await collectInsights();
      lastInsightsRefresh = now;
      return res.json({ cached: false, insights: cachedInsights });
    } catch (err) {
      logger.error({ err }, 'Echec refresh insights');
      return res.status(500).json({ error: 'insights_error', message: err.message });
    }
  });

  // Frontend : build Vue 3 (frontend/dist). Surchargeable via DASHBOARD_STATIC_DIR.
  const publicDir = process.env.DASHBOARD_STATIC_DIR || path.join(__dirname, '..', '..', 'frontend', 'dist');
  app.use(express.static(publicDir));

  // Fallback SPA (history mode) : tout ce qui n'est pas /api ni un asset -> index.html
  app.get(/^(?!\/api|\/healthz).*/, (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'), (err) => {
      if (err) res.status(404).end();
    });
  });

  return app;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const app = createApp();
  app.listen(config.dashboard.port, () => {
    logger.info({ port: config.dashboard.port }, 'Dashboard demarre');
  });
}
