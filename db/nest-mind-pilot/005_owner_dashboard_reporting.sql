-- Isolated Nest Mind pilot only. No storefront access. No raw jobs, quotes or personal identifiers.
CREATE SCHEMA IF NOT EXISTS nest_mind_dashboard;
CREATE VIEW nest_mind_dashboard.owner_dashboard_summary AS
SELECT
 (SELECT count(*) FROM nest_mind_pilot.catalog_reference) AS catalog,
 (SELECT count(*) FROM nest_mind_pilot.market_observations WHERE observed_at >= now() - interval '24 hours') AS market,
 (SELECT count(*) FROM nest_mind_pilot.supplier_opportunities) AS suppliers,
 (SELECT count(*) FROM nest_mind_pilot.execution_jobs WHERE status='pending') AS pending,
 (SELECT count(*) FROM nest_mind_pilot.execution_jobs WHERE status='completed') AS completed,
 EXISTS(SELECT 1 FROM nest_mind_pilot.controls WHERE paused=false) AS enabled;
-- Provision nest_mind_dashboard_reader separately, read-only and scoped to this schema.
-- Do not promote dashboard until its existing owner protection is independently verified.
