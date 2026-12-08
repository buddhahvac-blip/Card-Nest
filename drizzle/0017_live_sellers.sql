-- Seller-only pilot authorization. Never grants platform administration or money access.
CREATE TABLE IF NOT EXISTS cardnest_v1.live_sellers (
 user_id text PRIMARY KEY,
 channel_name text NOT NULL CHECK(length(channel_name) BETWEEN 3 AND 48),
 category text NOT NULL CHECK(category IN ('pokemon','one-piece','other-cards','collectibles')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined','suspended')),
 adult_attested boolean NOT NULL CHECK(adult_attested),
 submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 reviewed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS live_seller_channel_name ON cardnest_v1.live_sellers(lower(channel_name));
CREATE TABLE IF NOT EXISTS cardnest_v1.live_seller_reviews (
 id uuid PRIMARY KEY,
 seller_id text NOT NULL REFERENCES cardnest_v1.live_sellers(user_id),
 reviewed_by text NOT NULL,
 decision text NOT NULL CHECK(decision IN ('approved','declined','suspended')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
