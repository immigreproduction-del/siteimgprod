CREATE TABLE IF NOT EXISTS community_daily_votes (
  vote_day TEXT NOT NULL,
  user_id TEXT NOT NULL,
  choice TEXT NOT NULL CHECK (choice IN ('keur', 'ouin')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (vote_day, user_id),
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_daily_votes_day_idx
  ON community_daily_votes(vote_day, created_at);
