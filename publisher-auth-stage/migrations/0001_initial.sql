CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  google_subject TEXT UNIQUE NOT NULL,
  email TEXT,
  display_name TEXT,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE youtube_connections (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_id TEXT NOT NULL,
  channel_title TEXT NOT NULL,
  refresh_token_encrypted TEXT NOT NULL,
  encryption_iv TEXT NOT NULL,
  granted_scopes TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE sessions (
  session_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);
CREATE INDEX sessions_expiry ON sessions (expires_at);

CREATE TABLE oauth_states (
  state_hash TEXT PRIMARY KEY NOT NULL,
  browser_nonce_hash TEXT NOT NULL,
  pkce_verifier_encrypted TEXT NOT NULL,
  encryption_iv TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX oauth_states_expiry ON oauth_states (expires_at);
