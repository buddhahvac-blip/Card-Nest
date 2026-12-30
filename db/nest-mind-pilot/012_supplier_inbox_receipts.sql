-- Isolated Nest Mind pilot ONLY. Review evidence, never orders or payments.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.supplier_inbox_receipts (
 owner_id text NOT NULL,
 execution_id text NOT NULL CHECK(execution_id ~ '^[0-9]{1,20}$'),
 observed_at timestamptz NOT NULL,
 matched_messages integer NOT NULL CHECK(matched_messages BETWEEN 0 AND 10),
 candidate_count integer NOT NULL CHECK(candidate_count BETWEEN 0 AND 40),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,execution_id)
);
CREATE TABLE IF NOT EXISTS nest_mind_pilot.supplier_quote_drafts (
 owner_id text NOT NULL,
 evidence_ref text NOT NULL CHECK(evidence_ref ~ '^q_[a-f0-9]{64}$'),
 source_execution_id text NOT NULL,
 sku text NOT NULL CHECK(sku IN ('E02','E08','E09','E14')),
 supplier text NOT NULL CHECK(supplier IN ('boba-tea-tcg','zulus-games','cash-cards-unlimited')),
 quoted_on date,
 unit_price_cents integer CHECK(unit_price_cents BETWEEN 1 AND 100000000),
 reported_quantity integer CHECK(reported_quantity BETWEEN 1 AND 100000),
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner_id,evidence_ref),
 FOREIGN KEY(owner_id,source_execution_id) REFERENCES nest_mind_pilot.supplier_inbox_receipts(owner_id,execution_id),
 CHECK((supplier='boba-tea-tcg' AND sku IN ('E09','E14')) OR (supplier='zulus-games' AND sku='E02') OR (supplier='cash-cards-unlimited' AND sku='E08'))
);
REVOKE ALL ON nest_mind_pilot.supplier_inbox_receipts,nest_mind_pilot.supplier_quote_drafts FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.supplier_inbox_receipts,nest_mind_pilot.supplier_quote_drafts TO nest_mind_app;
GRANT INSERT(owner_id,execution_id,observed_at,matched_messages,candidate_count) ON nest_mind_pilot.supplier_inbox_receipts TO nest_mind_app;
GRANT INSERT(owner_id,evidence_ref,source_execution_id,sku,supplier,quoted_on,unit_price_cents,reported_quantity) ON nest_mind_pilot.supplier_quote_drafts TO nest_mind_app;
