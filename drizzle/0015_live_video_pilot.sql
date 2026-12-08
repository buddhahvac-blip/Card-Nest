-- Closed, direct peer video signaling, no media storage or payment records.
CREATE TABLE IF NOT EXISTS cardnest_v1.live_video_sessions (
 room_id uuid PRIMARY KEY REFERENCES cardnest_v1.live_rehearsal_rooms(id),
 generation uuid NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS cardnest_v1.live_video_peers (
 id uuid PRIMARY KEY,
 room_id uuid NOT NULL REFERENCES cardnest_v1.live_video_sessions(room_id) ON DELETE CASCADE,
 viewer_id text NOT NULL,
 offer text NOT NULL CHECK(length(offer) BETWEEN 10 AND 20000),
 answer text CHECK(answer IS NULL OR length(answer) BETWEEN 10 AND 20000),
 expires_at timestamptz NOT NULL,
 UNIQUE(room_id,viewer_id)
);
CREATE INDEX IF NOT EXISTS live_video_sessions_expiry ON cardnest_v1.live_video_sessions(expires_at);
CREATE INDEX IF NOT EXISTS live_video_peers_expiry ON cardnest_v1.live_video_peers(expires_at);
