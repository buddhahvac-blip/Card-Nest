-- Isolated pilot source references; no credentials or private correspondence committed.
CREATE TABLE nest_mind_pilot.supplier_terms_evidence (
evidence_key text PRIMARY KEY, source_ref text NOT NULL, source_date date NOT NULL,
term_status text NOT NULL CHECK(term_status IN ('historical','proposed','conditional','needs-documentation')),
freight_status text NOT NULL CHECK(freight_status IN ('supplier-coverage-proposed','destination-quote-required','conditional-quote-required','not-applicable')),
card_fee_bps integer CHECK(card_fee_bps BETWEEN 0 AND 10000), first_card_order_limit_cents integer CHECK(first_card_order_limit_cents>=0),
alternative_payment_fee_bps integer CHECK(alternative_payment_fee_bps BETWEEN 0 AND 10000),
qualification_missing text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());

CREATE TABLE nest_mind_pilot.selling_fee_reference (
reference_key text PRIMARY KEY, market text NOT NULL, category text NOT NULL, reference_date date NOT NULL,
commission_bps integer NOT NULL CHECK(commission_bps BETWEEN 0 AND 10000), processing_bps integer NOT NULL CHECK(processing_bps BETWEEN 0 AND 10000), fixed_processing_cents integer NOT NULL CHECK(fixed_processing_cents>=0),
processing_basis text NOT NULL, local_tax_applies boolean NOT NULL, source_url text NOT NULL, tax_source_url text NOT NULL,
reference_only boolean NOT NULL DEFAULT true CHECK(reference_only), note text NOT NULL);