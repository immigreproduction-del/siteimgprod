CREATE TABLE IF NOT EXISTS community_listening_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  track_id TEXT NOT NULL,
  track_title TEXT,
  verified INTEGER NOT NULL DEFAULT 0,
  recorded_at TEXT,
  listen_source TEXT,
  progress_ratio REAL,
  played_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_listening_events_user_idx
  ON community_listening_events(user_id, played_at DESC);

CREATE INDEX IF NOT EXISTS community_listening_events_dedupe_idx
  ON community_listening_events(user_id, track_id, played_at DESC);

CREATE INDEX IF NOT EXISTS community_listening_events_user_title_idx
  ON community_listening_events(user_id, track_title, played_at DESC);

CREATE INDEX IF NOT EXISTS community_listening_events_verified_date_idx
  ON community_listening_events(verified, played_at DESC);
