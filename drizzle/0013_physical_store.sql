-- Additive physical inventory; separate from digital pack and ownership tables.
CREATE TABLE IF NOT EXISTS cardnest_v1.physical_inventory (
 sku text PRIMARY KEY CHECK (sku ~ '^[A-Z0-9][A-Z0-9-]{1,47}$'),
 name text NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
 category text NOT NULL CHECK (category IN ('pokemon','one-piece','other')),
 condition text NOT NULL CHECK (length(condition) BETWEEN 2 AND 120),
 price_cents integer NOT NULL CHECK (price_cents BETWEEN 100 AND 10000000),
 quantity integer NOT NULL CHECK (quantity BETWEEN 0 AND 10000),
 photo_path text NOT NULL DEFAULT '',
 verified boolean NOT NULL DEFAULT false,
 revision integer NOT NULL DEFAULT 1 CHECK (revision>=1),
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by text NOT NULL,
 CHECK (NOT verified OR photo_path ~ '^/(physical-store|pokemon-collectibles|one-piece-collectibles)/real/[A-Za-z0-9_-]+[.](webp|png|jpg|jpeg)$')
);
