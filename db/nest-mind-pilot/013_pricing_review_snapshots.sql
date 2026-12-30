-- Isolated, read-only dashboard evidence. No storefront writes or publication privileges.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.pricing_review_snapshots (
 owner_id text NOT NULL,
 snapshot_key text NOT NULL CHECK(snapshot_key ~ '^[a-z0-9_-]{1,100}$'),
 feed_updated_at timestamptz NOT NULL,
 catalog_observed_at timestamptz NOT NULL,
 status text NOT NULL CHECK(status IN ('PARTIAL_SOURCE_EVIDENCE','DAILY_REVIEW_READY')),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,snapshot_key)
);
REVOKE ALL ON nest_mind_pilot.pricing_review_snapshots FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.pricing_review_snapshots TO nest_mind_app;

-- Immutable owner-scoped internal eligibility records; this table grants no publish authority.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.pricing_approval_reviews(
 owner_id text NOT NULL, request_id uuid NOT NULL, snapshot_key text NOT NULL,
 sku text NOT NULL CHECK(sku ~ '^[A-Z0-9_-]{1,40}$'),
 decision text NOT NULL CHECK(decision IN ('HELD','INTERNAL_APPROVAL_ELIGIBLE')),
 reasons jsonb NOT NULL CHECK(jsonb_typeof(reasons)='array'),
 proposed_price_cents integer CHECK(proposed_price_cents>0),
 market_price_cents integer NOT NULL CHECK(market_price_cents>0),
 margin_floor_cents integer NOT NULL CHECK(margin_floor_cents>0),
 margin_bps bigint NOT NULL,
 price_change_bps bigint NOT NULL CHECK(price_change_bps>=0),
 policy_cap_bps integer NOT NULL CHECK(policy_cap_bps BETWEEN 0 AND 10000),
 quote_reference_hash text NOT NULL CHECK(quote_reference_hash ~ '^[a-f0-9]{64}$'),
 reviewed_at timestamptz NOT NULL, PRIMARY KEY(owner_id,request_id),
 FOREIGN KEY(owner_id,snapshot_key) REFERENCES nest_mind_pilot.pricing_review_snapshots(owner_id,snapshot_key),
 CHECK((decision='HELD' AND proposed_price_cents IS NULL) OR (decision='INTERNAL_APPROVAL_ELIGIBLE' AND proposed_price_cents IS NOT NULL))
);
REVOKE ALL ON nest_mind_pilot.pricing_approval_reviews FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.pricing_approval_reviews TO nest_mind_app;
GRANT INSERT(owner_id,request_id,snapshot_key,sku,decision,reasons,proposed_price_cents,market_price_cents,margin_floor_cents,margin_bps,price_change_bps,policy_cap_bps,quote_reference_hash,reviewed_at) ON nest_mind_pilot.pricing_approval_reviews TO nest_mind_app;
