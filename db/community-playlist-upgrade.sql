-- A executer une seule fois dans la console D1 pour une base deja existante.
ALTER TABLE community_playlists ADD COLUMN cover_url TEXT;

CREATE TABLE IF NOT EXISTS community_playlist_comments (
  id TEXT PRIMARY KEY,
  playlist_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (playlist_id) REFERENCES community_playlists(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES community_users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS community_playlist_comments_playlist_idx ON community_playlist_comments(playlist_id, created_at DESC);
