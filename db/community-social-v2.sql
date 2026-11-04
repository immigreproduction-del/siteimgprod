-- Execute once after community-social-feed.sql.
ALTER TABLE community_posts ADD COLUMN poll_question TEXT;
ALTER TABLE community_posts ADD COLUMN poll_options_json TEXT;
ALTER TABLE community_post_comments ADD COLUMN parent_comment_id TEXT;

CREATE TABLE IF NOT EXISTS community_post_reactions (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  reaction TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_post_bookmarks (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_poll_votes (
  post_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  option_index INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id),
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_post_reactions_post_idx ON community_post_reactions(post_id);
CREATE INDEX IF NOT EXISTS community_post_bookmarks_user_idx ON community_post_bookmarks(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS community_poll_votes_post_idx ON community_poll_votes(post_id);
