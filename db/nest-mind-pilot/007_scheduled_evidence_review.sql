-- Preview-only, deterministic scheduled review. Default paused. One report per HST day and source. Never enable business execution.
CREATE TABLE nest_mind_dashboard.scheduler_control (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false);

INSERT INTO nest_mind_dashboard.scheduler_control(singleton,enabled) VALUES(true,false);

CREATE TABLE nest_mind_dashboard.scheduled_evidence_reports (
review_day date NOT NULL, reviewed_at timestamptz NOT NULL, source text NOT NULL CHECK(source IN ('scheduled-evidence-review','scheduler-test')),
fresh_sku_count integer NOT NULL CHECK(fresh_sku_count>=0), above_index integer NOT NULL CHECK(above_index BETWEEN 0 AND fresh_sku_count),
rejected_market_rows integer NOT NULL CHECK(rejected_market_rows>=0), unconfirmed_units integer NOT NULL CHECK(unconfirmed_units>=0),
supplier_count integer NOT NULL CHECK(supplier_count>=0), pricing_ready boolean NOT NULL CHECK(NOT pricing_ready), procurement_ready boolean NOT NULL CHECK(NOT procurement_ready),
PRIMARY KEY(review_day,source));

CREATE VIEW nest_mind_dashboard.latest_evidence_reports AS
SELECT reviewed_at,source,fresh_sku_count,above_index,rejected_market_rows,unconfirmed_units,supplier_count,pricing_ready,procurement_ready FROM nest_mind_dashboard.evidence_reports
UNION ALL SELECT reviewed_at,source,fresh_sku_count,above_index,rejected_market_rows,unconfirmed_units,supplier_count,pricing_ready,procurement_ready FROM nest_mind_dashboard.scheduled_evidence_reports;

CREATE FUNCTION nest_mind_dashboard.run_scheduled_review(p_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $fn$
DECLARE v_now timestamptz:=statement_timestamp(); v_day date:=(v_now AT TIME ZONE 'Pacific/Honolulu')::date;
v_source text:=CASE WHEN p_test THEN 'scheduler-test' ELSE 'scheduled-evidence-review' END; v_enabled boolean; v_rows int; v_report jsonb;
BEGIN
 SELECT enabled INTO v_enabled FROM nest_mind_dashboard.scheduler_control WHERE singleton FOR SHARE;
 IF v_enabled IS DISTINCT FROM true THEN RETURN jsonb_build_object('status','paused','canSpend',false,'canSend',false,'canExecute',false); END IF;
 WITH latest AS (
 SELECT c.sku,c.product_name,c.catalog_price_cents,m.price_cents,m.source_url,m.source_name,m.region,m.observation_type,m.observed_at
 FROM nest_mind_pilot.catalog_reference c JOIN LATERAL(
 SELECT price_cents,source_url,source_name,region,observation_type,observed_at FROM nest_mind_pilot.market_observations WHERE sku=c.sku ORDER BY observed_at DESC,id DESC LIMIT 1
 ) m ON true ORDER BY c.sku LIMIT 100
 ), validated AS (
 SELECT *, (sku IS NOT NULL AND length(btrim(sku)) BETWEEN 1 AND 100 AND length(btrim(product_name)) BETWEEN 1 AND 200 AND length(btrim(source_name)) BETWEEN 1 AND 160 AND source_url ~ '^https://ccgindex[.]com/item/[0-9]+$' AND region='US national' AND observation_type='market_index' AND catalog_price_cents BETWEEN 0 AND 100000000 AND price_cents BETWEEN 1 AND 100000000 AND observed_at IS NOT NULL) IS TRUE AS valid FROM latest
 ), summary AS (
 SELECT count(*) FILTER(WHERE valid AND observed_at BETWEEN v_now-interval '24 hours' AND v_now)::integer AS fresh,
 count(*) FILTER(WHERE valid AND observed_at BETWEEN v_now-interval '24 hours' AND v_now AND catalog_price_cents>price_cents)::integer AS above,
 count(*) FILTER(WHERE NOT valid)::integer AS rejected FROM validated
 )
 INSERT INTO nest_mind_dashboard.scheduled_evidence_reports(review_day,reviewed_at,source,fresh_sku_count,above_index,rejected_market_rows,unconfirmed_units,supplier_count,pricing_ready,procurement_ready)
 SELECT v_day,v_now,v_source,fresh,above,rejected,
 (SELECT COALESCE(sum(proposed_units),0)::integer FROM nest_mind_pilot.planned_allocations WHERE custody_status='unconfirmed'),
 (SELECT count(*)::integer FROM nest_mind_pilot.supplier_opportunities),false,false FROM summary
 ON CONFLICT(review_day,source) DO NOTHING;
 GET DIAGNOSTICS v_rows=ROW_COUNT;
 SELECT to_jsonb(r) INTO v_report FROM nest_mind_dashboard.scheduled_evidence_reports r WHERE review_day=v_day AND source=v_source;
 RETURN jsonb_build_object('status',CASE WHEN v_rows=1 THEN 'recorded' ELSE 'duplicate' END,'report',v_report,'canSpend',false,'canSend',false,'canExecute',false);
END $fn$;

REVOKE ALL ON FUNCTION nest_mind_dashboard.run_scheduled_review(boolean) FROM PUBLIC;

GRANT SELECT ON nest_mind_dashboard.latest_evidence_reports TO nest_mind_dashboard_reader;
