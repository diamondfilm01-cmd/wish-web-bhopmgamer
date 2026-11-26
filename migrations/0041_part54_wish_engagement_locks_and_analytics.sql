-- Part 54: Wish Engagement (Reactions & Thank-You Replies), Creator View Analytics & Privacy Locks (PIN + Scheduled Midnight Unlock)

ALTER TABLE wishes ADD COLUMN first_viewed_at TEXT;
ALTER TABLE wishes ADD COLUMN last_viewed_at TEXT;
ALTER TABLE wishes ADD COLUMN total_view_seconds INTEGER DEFAULT 0;
ALTER TABLE wishes ADD COLUMN view_sessions INTEGER DEFAULT 0;
ALTER TABLE wishes ADD COLUMN lock_pin_hash TEXT DEFAULT '';
ALTER TABLE wishes ADD COLUMN lock_pin_salt TEXT DEFAULT '';
ALTER TABLE wishes ADD COLUMN lock_pin_hint TEXT DEFAULT '';
ALTER TABLE wishes ADD COLUMN unlock_at TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS wish_reactions (
  id TEXT PRIMARY KEY,
  wish_id TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '❤️',
  reply_name TEXT DEFAULT '',
  reply_message TEXT DEFAULT '',
  ip_hash TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wish_reactions_wish_id ON wish_reactions(wish_id);
CREATE INDEX IF NOT EXISTS idx_wish_reactions_created_at ON wish_reactions(created_at);
