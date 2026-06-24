-- Schema applicatif facebook-meta-bot-v2
-- Applique automatiquement au premier demarrage du volume postgres
-- (via docker/postgres/init/00-init.sh), ou manuellement :
--   docker exec -i postgres psql -U meta_bot -d meta_bot < sql/schema.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS raw_webhook_events (
  id UUID PRIMARY KEY,
  request_id TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip TEXT,
  headers JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY,
  thread_id TEXT NOT NULL UNIQUE,
  channel TEXT NOT NULL,
  page_id TEXT NOT NULL,
  user_id TEXT,
  human_takeover_active BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'open',
  last_user_inbound_at TIMESTAMPTZ,
  last_ai_reply_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inbound_events (
  id UUID PRIMARY KEY,
  request_id TEXT,
  provider TEXT NOT NULL,
  channel TEXT NOT NULL,
  event_type TEXT NOT NULL,
  page_id TEXT NOT NULL,
  user_id TEXT,
  source_object_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outbound_messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  provider_message_id TEXT,
  text TEXT NOT NULL,
  status TEXT NOT NULL,
  response_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  level TEXT NOT NULL,
  event_name TEXT NOT NULL,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pages (
  id UUID PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  fb_page_id TEXT UNIQUE,
  fb_url TEXT,
  ig_id TEXT,
  ad_account_id TEXT,
  page_access_token_enc TEXT,
  app_secret_enc TEXT,
  verify_token TEXT,
  token_expires_at TIMESTAMPTZ,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dashboard_users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS metric_samples (
  id BIGSERIAL PRIMARY KEY,
  page_id UUID REFERENCES pages(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  metric TEXT NOT NULL,
  value DOUBLE PRECISION,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS daily_reports (
  id UUID PRIMARY KEY,
  report_date DATE NOT NULL,
  period TEXT,
  metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  summary TEXT,
  full_text TEXT,
  delivery_json JSONB,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inbound_events_page ON inbound_events(page_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inbound_events_thread ON inbound_events((payload_json->>'threadId'));
CREATE INDEX IF NOT EXISTS idx_conversations_page ON conversations(page_id);
CREATE INDEX IF NOT EXISTS idx_outbound_conv ON outbound_messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_event ON audit_logs(event_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_raw_received ON raw_webhook_events(received_at DESC);
CREATE INDEX IF NOT EXISTS idx_daily_reports_date ON daily_reports(report_date DESC);
CREATE INDEX IF NOT EXISTS idx_metric_samples ON metric_samples(page_id, metric, captured_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_metric_sample ON metric_samples(page_id, source, metric, captured_at);
