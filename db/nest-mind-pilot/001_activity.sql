-- Apply only to the dedicated Nest Mind preview database after reviewing its identity.
-- This is deliberately outside the live storefront's Drizzle migration directory.
CREATE SCHEMA IF NOT EXISTS nest_mind_pilot;
CREATE TABLE IF NOT EXISTS nest_mind_pilot.runs (
  owner_id text NOT NULL,
  request_id uuid NOT NULL,
  workflow text NOT NULL CHECK (workflow IN ('profitability','supplier')),
  completed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  outcome text NOT NULL CHECK (outcome IN ('owner-review','below-target','needs-evidence','eligible-offer','no-eligible-offer')),
  offer_count integer NOT NULL CHECK (offer_count BETWEEN 1 AND 10),
  eligible_count integer NOT NULL CHECK (eligible_count BETWEEN 0 AND offer_count),
  margin_bps bigint,
  PRIMARY KEY (owner_id,request_id),
  CHECK ((workflow='profitability' AND offer_count=1 AND outcome IN ('owner-review','below-target','needs-evidence') AND margin_bps IS NOT NULL AND eligible_count=CASE WHEN outcome='owner-review' THEN 1 ELSE 0 END) OR
         (workflow='supplier' AND offer_count>=2 AND outcome IN ('eligible-offer','no-eligible-offer') AND
          ((eligible_count>0 AND outcome='eligible-offer' AND margin_bps IS NOT NULL) OR
           (eligible_count=0 AND outcome='no-eligible-offer' AND margin_bps IS NULL))))
);
CREATE INDEX IF NOT EXISTS nest_mind_runs_owner_completed ON nest_mind_pilot.runs(owner_id,completed_at DESC);
CREATE TABLE IF NOT EXISTS nest_mind_pilot.events (
 owner_id text NOT NULL,
 request_id uuid NOT NULL,
 event_type text NOT NULL CHECK (event_type='completed'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(owner_id,request_id,event_type),
 FOREIGN KEY(owner_id,request_id) REFERENCES nest_mind_pilot.runs(owner_id,request_id)
);
REVOKE ALL ON SCHEMA nest_mind_pilot FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA nest_mind_pilot FROM PUBLIC;
