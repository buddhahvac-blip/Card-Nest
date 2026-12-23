-- Isolated recommendation-only pilot. Historical opportunities remain historical; current verified deal inputs are separate. Capital defaults to zero; no purchasing or external actions.\nCREATE TABLE nest_mind_pilot.commerce_capital_policy (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), available_cents bigint NOT NULL DEFAULT 0 CHECK(available_cents BETWEEN 0 AND 100000000), policy_verified boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());

INSERT INTO nest_mind_pilot.commerce_capital_policy(singleton,available_cents,policy_verified) VALUES (true,0,false);

CREATE TABLE nest_mind_pilot.verified_deal_inputs (
evidence_key text PRIMARY KEY, sku text NOT NULL, source_ref text NOT NULL, observed_at timestamptz NOT NULL,
identity_verified boolean NOT NULL DEFAULT false, quote_verified boolean NOT NULL DEFAULT false, resale_verified boolean NOT NULL DEFAULT false, costs_confirmed boolean NOT NULL DEFAULT false,
sale_cents integer NOT NULL CHECK(sale_cents BETWEEN 1 AND 100000000),
product_cents integer NOT NULL CHECK(product_cents BETWEEN 1 AND 100000000),
inbound_cents integer NOT NULL CHECK(inbound_cents BETWEEN 0 AND 100000000),
outbound_cents integer NOT NULL CHECK(outbound_cents BETWEEN 0 AND 100000000),
fee_cents integer NOT NULL CHECK(fee_cents BETWEEN 0 AND 100000000),
acquisition_cents integer NOT NULL CHECK(acquisition_cents BETWEEN 0 AND 100000000),
other_cents integer NOT NULL CHECK(other_cents BETWEEN 0 AND 100000000),
minimum_units integer NOT NULL CHECK(minimum_units BETWEEN 1 AND 10000));

CREATE FUNCTION nest_mind_pilot.deal_disposition(p_sale bigint,p_product bigint,p_inbound bigint,p_outbound bigint,p_fee bigint,p_acquisition bigint,p_other bigint,p_units bigint,p_available bigint,p_verified boolean) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = pg_catalog, pg_temp AS $fn$
SELECT CASE
WHEN p_verified IS DISTINCT FROM true OR p_sale IS NULL OR p_sale NOT BETWEEN 1 AND 100000000 OR p_product IS NULL OR p_product NOT BETWEEN 1 AND 100000000 OR p_inbound IS NULL OR p_inbound NOT BETWEEN 0 AND 100000000 OR p_outbound IS NULL OR p_outbound NOT BETWEEN 0 AND 100000000 OR p_fee IS NULL OR p_fee NOT BETWEEN 0 AND 100000000 OR p_acquisition IS NULL OR p_acquisition NOT BETWEEN 0 AND 100000000 OR p_other IS NULL OR p_other NOT BETWEEN 0 AND 100000000 OR p_units IS NULL OR p_units NOT BETWEEN 1 AND 10000 THEN 'needs-evidence'
WHEN (p_sale-p_product-p_inbound-p_outbound-p_fee-p_acquisition-p_other)*5 < p_sale THEN 'below-target'
WHEN p_available IS NULL OR p_available NOT BETWEEN 1 AND 100000000 OR (p_product+p_inbound)*p_units > p_available THEN 'capital-hold'
ELSE 'owner-review-only' END $fn$;

CREATE TABLE nest_mind_dashboard.commerce_review_reports (
review_day date NOT NULL, reviewed_at timestamptz NOT NULL, source text NOT NULL CHECK(source IN ('scheduler-test','scheduled-commerce-review')),
supplier_records integer NOT NULL CHECK(supplier_records>=0), missing_freight integer NOT NULL CHECK(missing_freight>=0), unverified_supplier integer NOT NULL CHECK(unverified_supplier>=0),
terms_count integer NOT NULL CHECK(terms_count>=0), fee_references integer NOT NULL CHECK(fee_references>=0),
candidate_count integer NOT NULL CHECK(candidate_count>=0), needs_evidence integer NOT NULL CHECK(needs_evidence>=0), below_target integer NOT NULL CHECK(below_target>=0), capital_hold integer NOT NULL CHECK(capital_hold>=0), owner_review integer NOT NULL CHECK(owner_review>=0),
capital_configured boolean NOT NULL,
CHECK(candidate_count=needs_evidence+below_target+capital_hold+owner_review), PRIMARY KEY(review_day,source));

CREATE FUNCTION nest_mind_dashboard.run_commerce_review(p_test boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $fn$
DECLARE v_now timestamptz:=statement_timestamp(); v_day date:=(v_now AT TIME ZONE 'Pacific/Honolulu')::date;
v_source text:=CASE WHEN p_test THEN 'scheduler-test' ELSE 'scheduled-commerce-review' END; v_enabled boolean; v_cap bigint; v_configured boolean; v_rows int; v_report jsonb;
BEGIN
SELECT enabled INTO v_enabled FROM nest_mind_dashboard.scheduler_control WHERE singleton FOR SHARE;
IF v_enabled IS DISTINCT FROM true THEN RETURN jsonb_build_object('status','paused','canSpend',false,'canSend',false,'canExecute',false); END IF;
SELECT available_cents,policy_verified AND available_cents>0 AND updated_at BETWEEN v_now-interval '24 hours' AND v_now INTO v_cap,v_configured FROM nest_mind_pilot.commerce_capital_policy WHERE singleton FOR SHARE;
IF v_configured IS DISTINCT FROM true THEN v_cap:=0; v_configured:=false; END IF;
WITH decisions AS (
SELECT nest_mind_pilot.deal_disposition(d.sale_cents,d.product_cents,d.inbound_cents,d.outbound_cents,d.fee_cents,d.acquisition_cents,d.other_cents,d.minimum_units,v_cap,
d.identity_verified AND d.quote_verified AND d.resale_verified AND d.costs_confirmed AND length(btrim(d.source_ref))>0
AND d.observed_at BETWEEN v_now-interval '24 hours' AND v_now
AND c.sku IS NOT NULL AND s.evidence_key IS NOT NULL AND s.offer_kind IN ('wholesale','consignment-recovery')) AS disposition
FROM nest_mind_pilot.verified_deal_inputs d LEFT JOIN nest_mind_pilot.catalog_reference c ON c.sku=d.sku LEFT JOIN nest_mind_pilot.supplier_opportunities s ON s.evidence_key=d.evidence_key
), counts AS (SELECT count(*)::integer AS n,count(*) FILTER(WHERE disposition='needs-evidence')::integer AS evidence,count(*) FILTER(WHERE disposition='below-target')::integer AS below,count(*) FILTER(WHERE disposition='capital-hold')::integer AS cap,count(*) FILTER(WHERE disposition='owner-review-only')::integer AS qualified FROM decisions)
INSERT INTO nest_mind_dashboard.commerce_review_reports(review_day,reviewed_at,source,supplier_records,missing_freight,unverified_supplier,terms_count,fee_references,candidate_count,needs_evidence,below_target,capital_hold,owner_review,capital_configured)
SELECT v_day,v_now,v_source,(SELECT count(*)::integer FROM nest_mind_pilot.supplier_opportunities),(SELECT count(*)::integer FROM nest_mind_pilot.supplier_opportunities WHERE shipping_cost_cents IS NULL),(SELECT count(*)::integer FROM nest_mind_pilot.supplier_opportunities s WHERE NOT EXISTS(SELECT 1 FROM nest_mind_pilot.verified_deal_inputs d WHERE d.evidence_key=s.evidence_key AND d.identity_verified AND d.quote_verified AND d.observed_at BETWEEN v_now-interval '24 hours' AND v_now)),(SELECT count(*)::integer FROM nest_mind_pilot.supplier_terms_evidence),(SELECT count(*)::integer FROM nest_mind_pilot.selling_fee_reference),n,evidence,below,cap,qualified,v_configured FROM counts
ON CONFLICT(review_day,source) DO NOTHING;
GET DIAGNOSTICS v_rows=ROW_COUNT;
SELECT to_jsonb(r) INTO v_report FROM nest_mind_dashboard.commerce_review_reports r WHERE review_day=v_day AND source=v_source;
RETURN jsonb_build_object('status',CASE WHEN v_rows=1 THEN 'recorded' ELSE 'duplicate' END,'report',v_report,'canSpend',false,'canSend',false,'canExecute',false);
END $fn$;

REVOKE ALL ON FUNCTION nest_mind_dashboard.run_commerce_review(boolean) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION nest_mind_dashboard.run_commerce_review(boolean) TO nest_mind_review_scheduler;

GRANT SELECT ON nest_mind_dashboard.commerce_review_reports TO nest_mind_dashboard_reader;