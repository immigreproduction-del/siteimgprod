CREATE TABLE IF NOT EXISTS community_kafmillion_runs (
  run_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  reached_question INTEGER NOT NULL DEFAULT 0,
  reached_tier INTEGER NOT NULL DEFAULT 1,
  gain INTEGER NOT NULL DEFAULT 0,
  fifty_used INTEGER NOT NULL DEFAULT 0,
  phone_used INTEGER NOT NULL DEFAULT 0,
  audience_used INTEGER NOT NULL DEFAULT 0,
  outcome TEXT NOT NULL DEFAULT 'defeat',
  status TEXT NOT NULL DEFAULT 'settled',
  reward_slot_reserved INTEGER NOT NULL DEFAULT 0,
  started_at TEXT,
  settled_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS community_kafmillion_user_date_idx ON community_kafmillion_runs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS community_kafmillion_rank_idx ON community_kafmillion_runs(correct_answers DESC, gain DESC);
CREATE UNIQUE INDEX IF NOT EXISTS community_kafmillion_one_active_run_idx ON community_kafmillion_runs(user_id) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS community_kafmillion_reward_limits (
  user_id TEXT PRIMARY KEY,
  rewarded_games INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
