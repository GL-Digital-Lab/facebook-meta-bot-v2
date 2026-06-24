import 'dotenv/config';

function bool(v, def = false) {
  if (v === undefined || v === null || v === '') return def;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
}

function int(v, def) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}

function num(v, def) {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
}

function csv(v, def) {
  if (!v) return def;
  return String(v)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: int(process.env.PORT, 3000),
  appBaseUrl: process.env.APP_BASE_URL || '',
  timezone: process.env.APP_TIMEZONE || 'Europe/Paris',
  trustProxy: bool(process.env.TRUST_PROXY, false),
  logLevel: process.env.LOG_LEVEL || 'info',

  metaVerifyToken: process.env.META_VERIFY_TOKEN || '',
  metaAppSecret: process.env.META_APP_SECRET || '',
  metaPageAccessToken: process.env.META_PAGE_ACCESS_TOKEN || '',
  metaPageId: process.env.META_PAGE_ID || '',
  metaGraphVersion: process.env.META_GRAPH_VERSION || 'v22.0',
  autoReplyEnabled: bool(process.env.AUTO_REPLY_ENABLED, true),
  metaRequestTimeoutMs: int(process.env.META_REQUEST_TIMEOUT_MS, 10000),
  messengerWindowHours: int(process.env.MESSENGER_WINDOW_HOURS, 24),

  db: {
    host: process.env.DB_HOST || 'postgres',
    port: int(process.env.DB_PORT, 5432),
    database: process.env.DB_NAME || 'meta_bot',
    user: process.env.DB_USER || 'meta_bot',
    password: process.env.DB_PASSWORD || '',
  },

  redis: {
    host: process.env.REDIS_HOST || 'redis',
    port: int(process.env.REDIS_PORT, 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  queueName: process.env.QUEUE_NAME || 'meta-bot',

  n8nBaseUrl: process.env.N8N_BASE_URL || '',
  n8nInternalWebhookUrl: process.env.N8N_INTERNAL_WEBHOOK_URL || '',
  n8nApiKey: process.env.N8N_API_KEY || '',
  enableN8nRoutines: bool(process.env.ENABLE_N8N_ROUTINES, false),
  internalHookSecret: process.env.INTERNAL_HOOK_SECRET || '',

  ai: {
    provider: (process.env.AI_PROVIDER || 'none').toLowerCase(),
    apiKey: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || '',
    baseUrl: process.env.AI_BASE_URL || '',
    timeoutMs: int(process.env.AI_TIMEOUT_MS, 30000),
    maxTokens: int(process.env.AI_MAX_TOKENS, 600),
    minConfidence: num(process.env.AI_MIN_CONFIDENCE, 0.55),
  },

  adAccountId: process.env.META_AD_ACCOUNT_ID || '',
  adsAccessToken: process.env.META_ADS_ACCESS_TOKEN || '',

  report: {
    cron: process.env.DAILY_REPORT_CRON || '0 7 * * *',
    period: process.env.REPORT_PERIOD || 'day',
    pageMetrics: csv(process.env.REPORT_PAGE_METRICS, [
      'page_impressions',
      'page_impressions_unique',
      'page_post_engagements',
      'page_fans',
      'page_fan_adds',
      'page_views_total',
    ]),
    adsFields: csv(process.env.REPORT_ADS_FIELDS, [
      'spend',
      'impressions',
      'reach',
      'clicks',
      'ctr',
      'cpc',
    ]),
    adsDatePreset: process.env.REPORT_ADS_DATE_PRESET || 'yesterday',
  },

  whatsapp: {
    enabled: bool(process.env.WHATSAPP_ENABLED, false),
    token: process.env.WHATSAPP_ACCESS_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    recipients: csv(process.env.WHATSAPP_RECIPIENTS, []),
    templateName: process.env.WHATSAPP_TEMPLATE_NAME || 'daily_report',
    templateLang: process.env.WHATSAPP_TEMPLATE_LANG || 'fr',
    graphVersion: process.env.WHATSAPP_GRAPH_VERSION || process.env.META_GRAPH_VERSION || 'v22.0',
  },

  reportEmail: {
    enabled: bool(process.env.REPORT_EMAIL_ENABLED, false),
    to: process.env.REPORT_EMAIL_TO || '',
  },

  dashboard: {
    port: int(process.env.DASHBOARD_PORT, 3001),
    user: process.env.DASHBOARD_USER || '',
    password: process.env.DASHBOARD_PASSWORD || '',
    refreshMs: int(process.env.DASHBOARD_REFRESH_MS, 5000),
    insightsCooldownMs: int(process.env.DASHBOARD_INSIGHTS_COOLDOWN_MS, 60000),
  },

  security: {
    encryptionKey: process.env.ENCRYPTION_KEY || '',
    jwtSecret: process.env.DASHBOARD_JWT_SECRET || '',
    tokenTtlSec: int(process.env.DASHBOARD_TOKEN_TTL_SEC, 86400),
  },

  sampler: {
    cron: process.env.METRICS_SAMPLER_CRON || '7 */6 * * *',
  },
};

export function assertCriticalConfig(logger) {
  const missing = [];
  if (!config.metaVerifyToken) missing.push('META_VERIFY_TOKEN');
  if (!config.metaAppSecret) missing.push('META_APP_SECRET');
  if (!config.metaPageAccessToken) missing.push('META_PAGE_ACCESS_TOKEN');
  if (!config.metaPageId) missing.push('META_PAGE_ID');
  if (missing.length && logger) {
    logger.warn(
      { missing },
      'Configuration Meta incomplete — le webhook ne pourra pas repondre tant que ces variables ne sont pas definies',
    );
  }
  return missing;
}
