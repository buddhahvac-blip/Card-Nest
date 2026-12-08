-- Additive, isolated practice records. No physical inventory, payment or order mutations.
CREATE TABLE IF NOT EXISTS cardnest_v1.live_rehearsal_rooms (
 id uuid PRIMARY KEY, owner_id text NOT NULL, title text NOT NULL CHECK(length(title) BETWEEN 2 AND 100),
 status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','rehearsing','ended')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cardnest_v1.live_rehearsal_lots (
 id uuid PRIMARY KEY, room_id uuid NOT NULL REFERENCES cardnest_v1.live_rehearsal_rooms(id),
 name text NOT NULL CHECK(length(name) BETWEEN 2 AND 100),
 kind text NOT NULL CHECK(kind IN ('auction','fixed')),
 start_cents integer NOT NULL CHECK(start_cents BETWEEN 100 AND 10000000),
 duration_seconds integer NOT NULL CHECK(duration_seconds BETWEEN 15 AND 180),
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','active','complete','passed')),
 ends_at timestamptz, high_cents integer, high_user_id text,
 CHECK((high_cents IS NULL)=(high_user_id IS NULL)),
 CHECK(high_cents IS NULL OR high_cents BETWEEN start_cents AND 10000000),
 CHECK(status <> 'active' OR ends_at IS NOT NULL),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS live_rehearsal_one_active ON cardnest_v1.live_rehearsal_lots(room_id) WHERE status='active';
CREATE INDEX IF NOT EXISTS live_rehearsal_lots_room ON cardnest_v1.live_rehearsal_lots(room_id,created_at);
CREATE TABLE IF NOT EXISTS cardnest_v1.live_rehearsal_bids (
 id uuid PRIMARY KEY, lot_id uuid NOT NULL REFERENCES cardnest_v1.live_rehearsal_lots(id),
 bidder_id text NOT NULL, amount_cents integer NOT NULL CHECK(amount_cents BETWEEN 100 AND 10000000),
 request_key uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(lot_id,bidder_id,request_key)
);
