-- Isolated practice interaction. No free-text input, personal details, orders or payments.
CREATE TABLE IF NOT EXISTS cardnest_v1.live_chat_settings (
 room_id uuid PRIMARY KEY REFERENCES cardnest_v1.live_rehearsal_rooms(id),
 enabled boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS cardnest_v1.live_chat_members (
 room_id uuid NOT NULL REFERENCES cardnest_v1.live_rehearsal_rooms(id),
 user_id text NOT NULL,
 alias uuid NOT NULL,
 muted boolean NOT NULL DEFAULT false,
 PRIMARY KEY(room_id,user_id), UNIQUE(room_id,alias)
);
CREATE TABLE IF NOT EXISTS cardnest_v1.live_chat_messages (
 id uuid PRIMARY KEY, room_id uuid NOT NULL REFERENCES cardnest_v1.live_rehearsal_rooms(id),
 sender_id text NOT NULL, phrase text NOT NULL CHECK(phrase IN ('hello','thanks','closer','condition','next','nice','welcome','details','queue','break')),
 hidden boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 FOREIGN KEY(room_id,sender_id) REFERENCES cardnest_v1.live_chat_members(room_id,user_id)
);
CREATE INDEX IF NOT EXISTS live_chat_messages_room ON cardnest_v1.live_chat_messages(room_id,created_at DESC);
CREATE TABLE IF NOT EXISTS cardnest_v1.live_chat_reports (
 message_id uuid NOT NULL REFERENCES cardnest_v1.live_chat_messages(id),
 reporter_id text NOT NULL, PRIMARY KEY(message_id,reporter_id)
);
