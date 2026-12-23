-- Isolated marketing and lead reviews. Aggregate traffic only, no conversion claims, no contact details, no campaigns or spending.
CREATE TABLE nest_mind_pilot.marketing_capital_policy (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), available_cents bigint NOT NULL DEFAULT 0 CHECK(available_cents BETWEEN 0 AND 100000000), verified boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());

INSERT INTO nest_mind_pilot.marketing_capital_policy(singleton,available_cents,verified) VALUES(true,0,false);

CREATE TABLE nest_mind_pilot.marketing_scenarios (scenario_id text PRIMARY KEY,channel text NOT NULL CHECK(length(channel) BETWEEN 1 AND 80), source_ref text NOT NULL, observed_at timestamptz NOT NULL, evidence_verified boolean NOT NULL DEFAULT false, costs_confirmed boolean NOT NULL DEFAULT false,
projected_orders integer NOT NULL CHECK(projected_orders BETWEEN 1 AND 10000), sale_cents integer NOT NULL CHECK(sale_cents BETWEEN 1 AND 100000000), product_cents integer NOT NULL CHECK(product_cents BETWEEN 0 AND 100000000), inbound_cents integer NOT NULL CHECK(inbound_cents BETWEEN 0 AND 100000000), outbound_cents integer NOT NULL CHECK(outbound_cents BETWEEN 0 AND 100000000), fee_cents integer NOT NULL CHECK(fee_cents BETWEEN 0 AND 100000000), acquisition_cents integer NOT NULL CHECK(acquisition_cents BETWEEN 0 AND 100000000), other_cents integer NOT NULL CHECK(other_cents BETWEEN 0 AND 100000000), planned_spend_cents bigint NOT NULL CHECK(planned_spend_cents BETWEEN 0 AND 100000000));

CREATE TABLE nest_mind_pilot.customer_lead_evidence (lead_ref text PRIMARY KEY CHECK(lead_ref ~ '^[A-Za-z0-9_-]{1,100}$'), source_ref text NOT NULL, observed_at timestamptz NOT NULL, source_verified boolean NOT NULL DEFAULT false, contact_permitted boolean NOT NULL DEFAULT false, relevant boolean NOT NULL DEFAULT false);

CREATE FUNCTION nest_mind_pilot.marketing_disposition(sale bigint,non_acquisition bigint,acquisition bigint,orders bigint,planned bigint,capital bigint,verified boolean) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $f$
SELECT CASE WHEN verified IS DISTINCT FROM true OR sale IS NULL OR sale NOT BETWEEN 1 AND 100000000 OR non_acquisition IS NULL OR non_acquisition NOT BETWEEN 0 AND 500000000 OR acquisition IS NULL OR acquisition NOT BETWEEN 0 AND 100000000 OR orders IS NULL OR orders NOT BETWEEN 1 AND 10000 OR planned IS NULL OR planned NOT BETWEEN 0 AND 100000000 OR planned<acquisition*orders THEN 'needs-evidence'
WHEN (sale-non_acquisition-greatest(acquisition,(planned+orders-1)/orders))*5<sale THEN 'below-target'
WHEN capital IS NULL OR capital NOT BETWEEN 0 AND 100000000 OR planned>capital THEN 'capital-hold'
ELSE 'owner-review-only' END $f$;

CREATE FUNCTION nest_mind_pilot.customer_disposition(source_verified boolean,contact_permitted boolean,relevant boolean,observed_at timestamptz,now_at timestamptz) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $f$
SELECT CASE WHEN source_verified IS DISTINCT FROM true OR observed_at IS NULL OR now_at IS NULL OR observed_at NOT BETWEEN now_at-interval '24 hours' AND now_at THEN 'needs-evidence' WHEN contact_permitted IS TRUE AND relevant IS TRUE THEN 'owner-review-only' ELSE 'skip' END $f$;

CREATE TABLE nest_mind_dashboard.growth_review_reports (
review_day date NOT NULL, reviewed_at timestamptz NOT NULL,source text NOT NULL CHECK(source IN ('scheduler-test','scheduled-growth-review')),
traffic_as_of timestamptz NOT NULL,finance_as_of timestamptz NOT NULL,views_today bigint NOT NULL,views_7d bigint NOT NULL,sessions_30d bigint NOT NULL,recent_sessions bigint NOT NULL,tracked_sources bigint NOT NULL,store_click_categories bigint NOT NULL,digital_paid_orders bigint NOT NULL,
scenario_count integer NOT NULL,scenario_needs_evidence integer NOT NULL,scenario_below_target integer NOT NULL,scenario_capital_hold integer NOT NULL,scenario_owner_review integer NOT NULL,lead_count integer NOT NULL,lead_needs_evidence integer NOT NULL,lead_skip integer NOT NULL,lead_owner_review integer NOT NULL,capital_configured boolean NOT NULL,
PRIMARY KEY(review_day,source));

CREATE FUNCTION nest_mind_dashboard.run_growth_review(p_test boolean,p_traffic timestamptz,p_finance timestamptz,p_today bigint,p_week bigint,p_sessions bigint,p_recent bigint,p_sources bigint,p_clicks bigint,p_orders bigint) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $f$
DECLARE v_now timestamptz:=statement_timestamp(); v_day date:=(v_now AT TIME ZONE 'Pacific/Honolulu')::date; v_source text:=CASE WHEN p_test THEN 'scheduler-test' ELSE 'scheduled-growth-review' END; v_enabled boolean; v_cap bigint; v_configured boolean; v_rows int; v_report jsonb;
BEGIN
SELECT enabled INTO v_enabled FROM nest_mind_dashboard.scheduler_control WHERE singleton FOR SHARE;
IF v_enabled IS DISTINCT FROM true THEN RETURN jsonb_build_object('status','paused','canSpend',false,'canSend',false,'canExecute',false); END IF;
IF p_traffic IS NULL OR p_finance IS NULL OR p_traffic NOT BETWEEN v_now-interval '24 hours' AND v_now+interval '1 minute' OR p_finance NOT BETWEEN v_now-interval '24 hours' AND v_now+interval '1 minute'
OR EXISTS(SELECT 1 FROM unnest(ARRAY[p_today,p_week,p_sessions,p_recent,p_sources,p_clicks,p_orders]) AS n WHERE n IS NULL OR n NOT BETWEEN 0 AND 100000000) OR p_today>p_week OR p_recent>p_sessions THEN RETURN jsonb_build_object('status','invalid-or-stale-input','canSpend',false,'canSend',false,'canExecute',false);END IF;
SELECT available_cents,verified AND available_cents>0 AND updated_at BETWEEN v_now-interval '24 hours' AND v_now INTO v_cap,v_configured FROM nest_mind_pilot.marketing_capital_policy WHERE singleton FOR SHARE;
IF v_configured IS DISTINCT FROM true THEN v_cap:=0; v_configured:=false;END IF;
WITH campaigns AS (SELECT nest_mind_pilot.marketing_disposition(sale_cents,product_cents::bigint+inbound_cents+outbound_cents+fee_cents+other_cents,acquisition_cents,projected_orders,planned_spend_cents,v_cap,evidence_verified AND costs_confirmed AND length(btrim(source_ref))>0 AND observed_at BETWEEN v_now-interval '24 hours' AND v_now) AS disposition FROM nest_mind_pilot.marketing_scenarios),
leads AS (SELECT nest_mind_pilot.customer_disposition(source_verified AND length(btrim(source_ref))>0,contact_permitted,relevant,observed_at,v_now) AS disposition FROM nest_mind_pilot.customer_lead_evidence),
c AS (SELECT count(*)::integer AS n,count(*) FILTER(WHERE disposition='needs-evidence')::integer AS evidence,count(*) FILTER(WHERE disposition='below-target')::integer AS below,count(*) FILTER(WHERE disposition='capital-hold')::integer AS cap,count(*) FILTER(WHERE disposition='owner-review-only')::integer AS eligible FROM campaigns),
l AS (SELECT count(*)::integer AS n,count(*) FILTER(WHERE disposition='needs-evidence')::integer AS evidence,count(*) FILTER(WHERE disposition='skip')::integer AS skipped,count(*) FILTER(WHERE disposition='owner-review-only')::integer AS eligible FROM leads)
INSERT INTO nest_mind_dashboard.growth_review_reports SELECT v_day,v_now,v_source,p_traffic,p_finance,p_today,p_week,p_sessions,p_recent,p_sources,p_clicks,p_orders,c.n,c.evidence,c.below,c.cap,c.eligible,l.n,l.evidence,l.skipped,l.eligible,v_configured FROM c CROSS JOIN l ON CONFLICT(review_day,source) DO NOTHING;
GET DIAGNOSTICS v_rows=ROW_COUNT;
SELECT to_jsonb(r) INTO v_report FROM nest_mind_dashboard.growth_review_reports r WHERE review_day=v_day AND source=v_source;
RETURN jsonb_build_object('status',CASE WHEN v_rows=1 THEN 'recorded' ELSE 'duplicate' END,'report',v_report,'canSpend',false,'canSend',false,'canExecute',false);
END $f$;

REVOKE ALL ON FUNCTION nest_mind_dashboard.run_growth_review(boolean,timestamptz,timestamptz,bigint,bigint,bigint,bigint,bigint,bigint,bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION nest_mind_dashboard.run_growth_review(boolean,timestamptz,timestamptz,bigint,bigint,bigint,bigint,bigint,bigint,bigint) TO nest_mind_review_scheduler;

GRANT SELECT ON nest_mind_dashboard.growth_review_reports TO nest_mind_dashboard_reader;