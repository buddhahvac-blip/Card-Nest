-- Private business observations and owner reconciliation; no production inventory or payment writes.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.business_show_evidence (
 owner_id text NOT NULL, evidence_key text NOT NULL CHECK(evidence_key ~ '^[a-f0-9]{64}$'),
 channel text NOT NULL CHECK(channel='hatch-foil-whatnot'), show_title text NOT NULL CHECK(length(show_title) BETWEEN 1 AND 250),
 show_started_at timestamptz NOT NULL, observed_at timestamptz NOT NULL, source_url text NOT NULL CHECK(source_url LIKE 'https://mail.google.com/%'),
 reported_sales_cents integer NOT NULL CHECK(reported_sales_cents>=0), tips_cents integer CHECK(tips_cents>=0), coupon_spend_cents integer CHECK(coupon_spend_cents>=0),
 promotion_spend_cents integer CHECK(promotion_spend_cents>=0), promotion_sales_cents integer CHECK(promotion_sales_cents>=0),
 orders integer CHECK(orders>=0), viewers integer CHECK(viewers>=0), buyers integer CHECK(buyers>=0), duration_minutes integer CHECK(duration_minutes>0), giveaway_orders integer CHECK(giveaway_orders>=0),
 recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,evidence_key)
);
REVOKE ALL ON nest_mind_pilot.business_show_evidence FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.business_show_evidence TO nest_mind_app;
CREATE TABLE IF NOT EXISTS nest_mind_pilot.business_finance_reconciliations (
 owner_id text NOT NULL, request_id uuid NOT NULL, channel text NOT NULL CHECK(channel IN ('hatch-foil-whatnot','nestrune-online','nestrune-retail','nestrune-event')),
 period_start date NOT NULL, period_end date NOT NULL CHECK(period_end>=period_start), source_hash text NOT NULL CHECK(source_hash ~ '^[a-f0-9]{64}$'),
 amounts jsonb NOT NULL CHECK(jsonb_typeof(amounts)='object'), evidence_confirmed boolean NOT NULL,
 operating_result_cents bigint, recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,request_id)
);
REVOKE ALL ON nest_mind_pilot.business_finance_reconciliations FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.business_finance_reconciliations TO nest_mind_app;
GRANT INSERT(owner_id,request_id,channel,period_start,period_end,source_hash,amounts,evidence_confirmed,operating_result_cents) ON nest_mind_pilot.business_finance_reconciliations TO nest_mind_app;
CREATE TABLE IF NOT EXISTS nest_mind_pilot.business_inventory_counts (
 owner_id text NOT NULL, request_id uuid NOT NULL, sku text NOT NULL CHECK(sku ~ '^[A-Z0-9_-]{1,80}$'), product_name text NOT NULL CHECK(length(product_name) BETWEEN 1 AND 180),
 stock_location text NOT NULL CHECK(stock_location IN ('nestrune','hatch-foil','retail-consignment','event')),
 ownership text NOT NULL CHECK(ownership IN ('owned','consigned-to-us','consigned-out')),
 counted_units integer NOT NULL CHECK(counted_units BETWEEN 0 AND 100000), reserved_units integer NOT NULL CHECK(reserved_units BETWEEN 0 AND counted_units),
 unit_cost_cents integer CHECK(unit_cost_cents>=0), reorder_threshold integer CHECK(reorder_threshold>=0),
 counted_at timestamptz NOT NULL, source_hash text NOT NULL CHECK(source_hash ~ '^[a-f0-9]{64}$'), physical_confirmed boolean NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,request_id)
);
REVOKE ALL ON nest_mind_pilot.business_inventory_counts FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.business_inventory_counts TO nest_mind_app;
GRANT INSERT(owner_id,request_id,sku,product_name,stock_location,ownership,counted_units,reserved_units,unit_cost_cents,reorder_threshold,counted_at,source_hash,physical_confirmed) ON nest_mind_pilot.business_inventory_counts TO nest_mind_app;
-- Only existing aggregate growth reports are exposed, never customer or raw traffic details.
CREATE OR REPLACE VIEW nest_mind_pilot.business_growth_summary AS
 SELECT c.owner_id,g.review_day,g.traffic_as_of,g.finance_as_of,g.views_today,g.views_7d,g.sessions_30d,g.digital_paid_orders
 FROM nest_mind_pilot.controls c CROSS JOIN nest_mind_dashboard.growth_review_reports g;
REVOKE ALL ON nest_mind_pilot.business_growth_summary FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.business_growth_summary TO nest_mind_app;
-- Provider statements are authoritative observations, not profit or a second revenue ledger.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.business_statement_evidence (
 owner_id text NOT NULL, evidence_key text NOT NULL CHECK(evidence_key ~ '^[a-f0-9]{64}$'),
 channel text NOT NULL CHECK(channel='hatch-foil-whatnot'), period_start date NOT NULL, period_end date NOT NULL CHECK(period_end>=period_start),
 source_label text NOT NULL CHECK(length(source_label) BETWEEN 1 AND 200), observed_at timestamptz NOT NULL,
 opening_balance_cents bigint NOT NULL, sales_cents bigint NOT NULL CHECK(sales_cents>=0), adjustment_income_cents bigint NOT NULL CHECK(adjustment_income_cents>=0),
 earnings_cents bigint NOT NULL CHECK(earnings_cents=sales_cents+adjustment_income_cents), platform_fee_cents bigint NOT NULL CHECK(platform_fee_cents>=0),
 promotion_cents bigint NOT NULL CHECK(promotion_cents>=0), shipping_cents bigint NOT NULL CHECK(shipping_cents>=0), total_costs_cents bigint NOT NULL CHECK(total_costs_cents>=platform_fee_cents+promotion_cents+shipping_cents), closing_balance_cents bigint NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,evidence_key)
);
REVOKE ALL ON nest_mind_pilot.business_statement_evidence FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.business_statement_evidence TO nest_mind_app;
