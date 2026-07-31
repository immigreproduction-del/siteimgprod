-- A executer une seule fois dans la meme base D1 que le binding IMMIGRE_DB.
ALTER TABLE community_users ADD COLUMN display_name TEXT;
ALTER TABLE community_users ADD COLUMN bio TEXT;
ALTER TABLE community_users ADD COLUMN avatar_url TEXT;
ALTER TABLE community_playlists ADD COLUMN featured INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS community_playlist_likes (
  playlist_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (playlist_id, user_id),
  FOREIGN KEY (playlist_id) REFERENCES community_playlists(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_playlist_favorites (
  playlist_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (playlist_id, user_id),
  FOREIGN KEY (playlist_id) REFERENCES community_playlists(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_playlist_likes_playlist_idx ON community_playlist_likes(playlist_id);
CREATE INDEX IF NOT EXISTS community_playlist_favorites_playlist_idx ON community_playlist_favorites(playlist_id);
