-- Part 56: Group Wish Signing Board & Digital Gift / Shagun Envelope

ALTER TABLE wishes ADD COLUMN group_wish_enabled INTEGER DEFAULT 0;
ALTER TABLE wishes ADD COLUMN group_invite_token TEXT DEFAULT '';
ALTER TABLE wishes ADD COLUMN gift_envelope_json TEXT DEFAULT '{}';

CREATE TABLE IF NOT EXISTS wish_group_signatures (
  id TEXT PRIMARY KEY,
  wish_id TEXT NOT NULL,
  signer_name TEXT NOT NULL,
  signer_relation TEXT DEFAULT '',
  message TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🎉',
  photo_url TEXT DEFAULT '',
  card_color TEXT DEFAULT 'rose',
  status TEXT NOT NULL DEFAULT 'approved',
  ip_hash TEXT DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wish_group_signatures_wish_id ON wish_group_signatures(wish_id);
CREATE INDEX IF NOT EXISTS idx_wish_group_signatures_created_at ON wish_group_signatures(created_at);
