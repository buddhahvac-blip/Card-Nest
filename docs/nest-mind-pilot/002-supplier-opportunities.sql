-- Isolated pilot only. No production migration or agent write permissions.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.supplier_opportunities (
 evidence_key text PRIMARY KEY CHECK (evidence_key ~ '^[a-z0-9_-]{1,100}$'),
 supplier_name text NOT NULL,
 product_name text NOT NULL,
 offer_kind text NOT NULL CHECK (offer_kind IN ('consignment-recovery','wholesale','account-onboarding')),
 min_units integer CHECK (min_units > 0),
 max_units integer CHECK (max_units > 0 AND (min_units IS NULL OR max_units >= min_units)),
 unit_cost_cents integer CHECK (unit_cost_cents > 0),
 quoted_on date NOT NULL,
 source_url text NOT NULL,
 status text NOT NULL CHECK (status IN ('proposed','historical','needs-documentation','conditional')),
 shipping_cost_cents integer CHECK (shipping_cost_cents >= 0),
 notes text NOT NULL,
 imported_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON nest_mind_pilot.supplier_opportunities TO nest_mind_app;
