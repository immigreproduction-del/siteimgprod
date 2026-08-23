CREATE TABLE IF NOT EXISTS community_calendar_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'event',
  repeats_yearly INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS community_calendar_date_idx ON community_calendar_events(event_date);
CREATE INDEX IF NOT EXISTS community_calendar_user_idx ON community_calendar_events(user_id);

CREATE TABLE IF NOT EXISTS community_ideas (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS community_ideas_created_idx ON community_ideas(created_at DESC);
CREATE INDEX IF NOT EXISTS community_ideas_status_idx ON community_ideas(status, created_at DESC);

CREATE TABLE IF NOT EXISTS community_idea_votes (
  idea_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (idea_id, user_id)
);
CREATE INDEX IF NOT EXISTS community_idea_votes_user_idx ON community_idea_votes(user_id);

CREATE TABLE IF NOT EXISTS community_blindtest_scores (
  user_id TEXT PRIMARY KEY,
  best_score INTEGER NOT NULL DEFAULT 0,
  best_time_ms INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  total_score INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS community_calendar_preferences (
  user_id TEXT PRIMARY KEY,
  reminders_enabled INTEGER NOT NULL DEFAULT 0,
  asked_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS community_calendar_preferences_enabled_idx ON community_calendar_preferences(reminders_enabled);

CREATE TABLE IF NOT EXISTS community_calendar_reminder_deliveries (
  event_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  occurrence_date TEXT NOT NULL,
  reminder_kind TEXT NOT NULL,
  sent_at TEXT NOT NULL,
  PRIMARY KEY (event_id, user_id, occurrence_date, reminder_kind)
);
