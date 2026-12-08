-- Listing IDs are distinct from invite-only practice room IDs.
CREATE TABLE IF NOT EXISTS cardnest_v1.live_show_listings (
 id uuid PRIMARY KEY,
 owner_id text NOT NULL,
 channel_name text NOT NULL CHECK(length(channel_name) BETWEEN 3 AND 48),
 category text NOT NULL CHECK(category IN ('pokemon','one-piece','other-cards','collectibles')),
 title text NOT NULL CHECK(length(title) BETWEEN 3 AND 80),
 starts_at timestamptz NOT NULL,
 first_party boolean NOT NULL DEFAULT false,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','cancelled','declined')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS live_show_listings_time ON cardnest_v1.live_show_listings(status,starts_at);
CREATE TABLE IF NOT EXISTS cardnest_v1.live_show_bookmarks (
 user_id text NOT NULL, listing_id uuid NOT NULL REFERENCES cardnest_v1.live_show_listings(id),
 PRIMARY KEY(user_id,listing_id)
);
