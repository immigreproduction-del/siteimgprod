CREATE TABLE IF NOT EXISTS community_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  media_url TEXT,
  media_type TEXT,
  media_public_id TEXT,
  shared_track_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  repost_of TEXT,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE,
  FOREIGN KEY (repost_of) REFERENCES community_posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_post_likes (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_post_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_posts_created_idx ON community_posts(created_at DESC);
CREATE INDEX IF NOT EXISTS community_posts_repost_idx ON community_posts(repost_of);
CREATE INDEX IF NOT EXISTS community_post_likes_post_idx ON community_post_likes(post_id);
CREATE INDEX IF NOT EXISTS community_post_comments_post_idx ON community_post_comments(post_id, created_at DESC);
