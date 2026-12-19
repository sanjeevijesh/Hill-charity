
      CREATE TABLE IF NOT EXISTS site_content (id INTEGER PRIMARY KEY CHECK(id=1), draft JSONB NOT NULL, published JSONB NOT NULL, version INTEGER NOT NULL DEFAULT 1, published_at TIMESTAMPTZ);
      CREATE TABLE IF NOT EXISTS content_history (id BIGSERIAL PRIMARY KEY, payload JSONB NOT NULL, action TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, auth_epoch TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL);
      CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires_at TIMESTAMPTZ NOT NULL);
      CREATE TABLE IF NOT EXISTS inquiries (id UUID PRIMARY KEY, kind TEXT NOT NULL, payload JSONB NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS donations (id UUID PRIMARY KEY, request_key UUID UNIQUE NOT NULL, order_id TEXT UNIQUE, amount INTEGER NOT NULL CHECK(amount>0), currency TEXT NOT NULL DEFAULT 'INR', donor JSONB NOT NULL, status TEXT NOT NULL DEFAULT 'created', payment_id TEXT UNIQUE, acknowledged_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS payment_events (event_id TEXT PRIMARY KEY, payload JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
    
ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS request_key UUID;
CREATE UNIQUE INDEX IF NOT EXISTS inquiries_request_key_idx ON inquiries(request_key);
ALTER TABLE donations ADD COLUMN IF NOT EXISTS reconciled_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS donations_reconcile_idx ON donations(reconciled_at NULLS FIRST,created_at);
CREATE INDEX IF NOT EXISTS inquiries_created_idx ON inquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS content_history_created_idx ON content_history(created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON admin_sessions(expires_at);
CREATE INDEX IF NOT EXISTS limits_expiry_idx ON rate_limits(expires_at);
CREATE TABLE IF NOT EXISTS mail_outbox (
 id BIGSERIAL PRIMARY KEY, message_key TEXT UNIQUE NOT NULL, payload JSONB NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, sent_at TIMESTAMPTZ, next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 locked_until TIMESTAMPTZ, last_error TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mail_outbox_pending_idx ON mail_outbox(next_attempt_at) WHERE sent_at IS NULL;
ALTER TABLE mail_outbox ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

-- Reporting range and classification indexes; no donation data is rewritten.
CREATE INDEX IF NOT EXISTS donations_report_date_idx ON donations(created_at DESC,id);
CREATE INDEX IF NOT EXISTS donations_report_status_date_idx ON donations(status,created_at DESC);
CREATE INDEX IF NOT EXISTS donations_report_mode_date_idx ON donations((COALESCE(donor->>'paymentMode','unknown')),created_at DESC);
CREATE INDEX IF NOT EXISTS donations_report_package_idx ON donations((donor->'package'->>'id'),created_at DESC) WHERE donor->'package'->>'id' IS NOT NULL;

-- Security additions preserve existing content and payment records.
CREATE TABLE IF NOT EXISTS admin_totp_used (identity_hash TEXT NOT NULL, step BIGINT NOT NULL, used_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(identity_hash,step));
ALTER TABLE content_history ADD COLUMN IF NOT EXISTS actor TEXT;
CREATE TABLE IF NOT EXISTS admin_credentials (
  username TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL,
  source_fingerprint TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
