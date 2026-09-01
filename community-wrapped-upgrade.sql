CREATE TABLE IF NOT EXISTS community_listening_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  track_id TEXT NOT NULL,
  track_title TEXT,
  played_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_listening_events_user_idx
  ON community_listening_events(user_id, played_at DESC);

CREATE INDEX IF NOT EXISTS community_listening_events_dedupe_idx
  ON community_listening_events(user_id, track_id, played_at DESC);

CREATE INDEX IF NOT EXISTS community_listening_events_user_title_idx
  ON community_listening_events(user_id, track_title, played_at DESC);
