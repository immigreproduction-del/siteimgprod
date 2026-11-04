-- Indexes used by the V2 activity center and personal recap.
-- This migration is idempotent and safe to execute more than once.
CREATE INDEX IF NOT EXISTS community_posts_user_created_idx
  ON community_posts(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS community_post_comments_created_idx
  ON community_post_comments(created_at DESC);

CREATE INDEX IF NOT EXISTS community_post_comments_user_created_idx
  ON community_post_comments(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS community_playlists_created_idx
  ON community_playlists(created_at DESC);

CREATE INDEX IF NOT EXISTS community_listening_events_user_verified_date_idx
  ON community_listening_events(user_id, verified, played_at DESC);

CREATE INDEX IF NOT EXISTS community_kafmillion_created_idx
  ON community_kafmillion_runs(created_at DESC);

CREATE INDEX IF NOT EXISTS community_blindtest_updated_idx
  ON community_blindtest_scores(updated_at DESC);

CREATE INDEX IF NOT EXISTS community_users_activity_seen_idx
  ON community_users(activity_consent, last_seen_at DESC);

CREATE INDEX IF NOT EXISTS community_kafpoints_inventory_equipped_idx
  ON community_kafpoints_inventory(user_id, item_type, equipped);

CREATE INDEX IF NOT EXISTS community_kafpoints_ledger_user_created_idx
  ON community_kafpoints_ledger(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS community_post_reactions_user_created_idx
  ON community_post_reactions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS community_post_bookmarks_user_created_idx
  ON community_post_bookmarks(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS community_poll_votes_user_created_idx
  ON community_poll_votes(user_id, created_at DESC);
