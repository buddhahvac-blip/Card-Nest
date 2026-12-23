-- Administrative import only, never treat proposed units as on-hand stock.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.planned_allocations (
 evidence_key text PRIMARY KEY CHECK (evidence_key ~ '^[a-z0-9_-]{1,100}$'),
 product_name text NOT NULL,
 proposed_units integer NOT NULL CHECK (proposed_units > 0),
 proposed_retail_cents integer NOT NULL CHECK (proposed_retail_cents >= 0),
 proposed_payout_cents integer NOT NULL CHECK (proposed_payout_cents BETWEEN 0 AND proposed_retail_cents),
 source_date date NOT NULL,
 source_url text NOT NULL,
 custody_status text NOT NULL DEFAULT 'unconfirmed' CHECK (custody_status = 'unconfirmed'),
 imported_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON nest_mind_pilot.planned_allocations TO nest_mind_app;
