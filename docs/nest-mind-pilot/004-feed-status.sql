-- Record feed health separately from verified sales and inventory.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.feed_status (
 feed_key text PRIMARY KEY CHECK (feed_key ~ '^[a-z0-9_-]{1,100}$'),
 source_name text NOT NULL,
 checked_at timestamptz NOT NULL DEFAULT now(),
 source_as_of timestamptz,
 status text NOT NULL CHECK (status IN ('observed','blocked','needs-evidence')),
 metric_value bigint,
 currency text,
 notes text NOT NULL
);
GRANT SELECT ON nest_mind_pilot.feed_status TO nest_mind_app;
