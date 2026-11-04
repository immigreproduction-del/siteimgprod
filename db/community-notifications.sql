CREATE TABLE IF NOT EXISTS community_notifications (
  id TEXT PRIMARY KEY,
  recipient_user_id TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  post_id TEXT,
  comment_id TEXT,
  created_at TEXT NOT NULL,
  read_at TEXT,
  FOREIGN KEY (recipient_user_id) REFERENCES community_users(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_user_id) REFERENCES community_users(id) ON DELETE CASCADE,
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (comment_id) REFERENCES community_post_comments(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_notifications_recipient_idx
  ON community_notifications(recipient_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS community_notifications_unread_idx
  ON community_notifications(recipient_user_id, read_at);
