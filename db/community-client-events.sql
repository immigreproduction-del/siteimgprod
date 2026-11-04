-- Privacy-first client diagnostics. No account, email, token, IP or device identifier is stored.
CREATE TABLE IF NOT EXISTS community_client_events (
  id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  surface TEXT NOT NULL,
  platform TEXT NOT NULL,
  path TEXT NOT NULL,
  message TEXT NOT NULL,
  context_json TEXT NOT NULL,
  runtime_version TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_client_events_created_at
  ON community_client_events(created_at);
