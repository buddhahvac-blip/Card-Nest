-- Isolated owner review only; no storefront, customer addresses, checkout or ordering privileges.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.supplier_direct_program_evidence (
 owner_id text NOT NULL, supplier_id text NOT NULL CHECK(supplier_id ~ '^[a-z0-9_-]{1,80}$'),
 evidence_key text NOT NULL CHECK(evidence_key ~ '^[a-f0-9]{64}$'),
 supplier_name text NOT NULL CHECK(length(supplier_name) BETWEEN 1 AND 100),
 observed_at timestamptz NOT NULL, source_url text NOT NULL CHECK(source_url LIKE 'https://%'),
 account_status text NOT NULL CHECK(account_status IN ('pending','onboarding-available','approved','blocked','unknown')),
 direct_status text NOT NULL CHECK(direct_status IN ('advertised','confirmed','not-supported','unknown')),
 offer_access text NOT NULL CHECK(offer_access IN ('manual-quote','authorized-feed','unconfirmed','unavailable')),
 image_status text NOT NULL CHECK(image_status IN ('permission-offered','verified','unconfirmed')),
 evidence_summary text NOT NULL CHECK(length(evidence_summary) BETWEEN 1 AND 400),
 next_step text NOT NULL CHECK(length(next_step) BETWEEN 1 AND 400),
 recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,supplier_id,evidence_key)
);
REVOKE ALL ON nest_mind_pilot.supplier_direct_program_evidence FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.supplier_direct_program_evidence TO nest_mind_app;
CREATE TABLE IF NOT EXISTS nest_mind_pilot.supplier_direct_offer_reviews (
 owner_id text NOT NULL, request_id uuid NOT NULL, supplier_id text NOT NULL,
 sku text NOT NULL CHECK(sku ~ '^[A-Z0-9_-]{1,40}$'), product_id integer NOT NULL CHECK(product_id>0),
 market_snapshot_key text NOT NULL, quote_reference_hash text NOT NULL CHECK(quote_reference_hash ~ '^[a-f0-9]{64}$'),
 destination_region text NOT NULL CHECK(destination_region ~ '^[A-Z]{2}$'), quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 20),
 observed_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
 decision text NOT NULL CHECK(decision IN ('HELD','REVIEW_ELIGIBLE')),
 reasons jsonb NOT NULL CHECK(jsonb_typeof(reasons)='array'),
 reviewed_costs jsonb NOT NULL CHECK(jsonb_typeof(reviewed_costs)='object'),
 minimum_unit_price_cents integer CHECK(minimum_unit_price_cents>0), market_reference_cents integer CHECK(market_reference_cents>0),
 recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,request_id),
 FOREIGN KEY(owner_id,market_snapshot_key) REFERENCES nest_mind_pilot.pricing_review_snapshots(owner_id,snapshot_key)
);
REVOKE ALL ON nest_mind_pilot.supplier_direct_offer_reviews FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.supplier_direct_offer_reviews TO nest_mind_app;
GRANT INSERT(owner_id,request_id,supplier_id,sku,product_id,market_snapshot_key,quote_reference_hash,destination_region,quantity,observed_at,expires_at,decision,reasons,reviewed_costs,minimum_unit_price_cents,market_reference_cents) ON nest_mind_pilot.supplier_direct_offer_reviews TO nest_mind_app;
