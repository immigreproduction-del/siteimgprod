CREATE TABLE IF NOT EXISTS community_kafpoints_purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  cost INTEGER NOT NULL,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, item_id)
);

CREATE TABLE IF NOT EXISTS community_kafpoints_inventory (
  user_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  equipped INTEGER NOT NULL DEFAULT 0,
  acquired_at TEXT NOT NULL,
  PRIMARY KEY(user_id, item_id)
);

CREATE INDEX IF NOT EXISTS community_kafpoints_purchase_user_idx
  ON community_kafpoints_purchases(user_id, created_at DESC);
