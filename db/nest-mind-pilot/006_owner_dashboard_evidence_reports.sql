-- Isolated pilot reporting only. Records verified executions of the read-only evidence-review function, not queued agent jobs.
CREATE TABLE nest_mind_dashboard.evidence_reports (
 reviewed_at timestamptz PRIMARY KEY,
 source text NOT NULL CHECK (source IN ('manual-evidence-review')),
 fresh_sku_count integer NOT NULL CHECK(fresh_sku_count>=0),
 above_index integer NOT NULL CHECK(above_index>=0 AND above_index<=fresh_sku_count),
 rejected_market_rows integer NOT NULL CHECK(rejected_market_rows>=0),
 unconfirmed_units integer NOT NULL CHECK(unconfirmed_units>=0),
 supplier_count integer NOT NULL CHECK(supplier_count>=0),
 pricing_ready boolean NOT NULL CHECK(NOT pricing_ready),
 procurement_ready boolean NOT NULL CHECK(NOT procurement_ready)
);
GRANT SELECT ON nest_mind_dashboard.evidence_reports TO nest_mind_dashboard_reader;
