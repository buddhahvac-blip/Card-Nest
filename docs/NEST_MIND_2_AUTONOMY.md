# Nest Mind 2.0 — autonomous commerce implementation plan
Owner-approved direction, December 20, 2026. Pilot branch only until acceptance gates pass.

## Objectives
Eliminate 75% of recurring manual hours net of review time; target 20% contribution margin after all variable costs; work toward $5,000 monthly net profit. These are targets, not measured results.

## Design
One Operations Manager routes typed events to bounded specialist workflows. Neon is the shared source of task state, evidence references, approval state and redacted audit records. Use deterministic calculations for pricing, stock, fees and reconciliation; use AI only for research, classification and drafts. Prefer events over polling; use bounded periodic reconciliation for missing events. No paid integrations or production promotion without a cost and readiness review.

## Agent contracts
- Procurement: authorized supplier feeds, exact SKU/edition/language, availability, quote expiry, landed Hawaii freight, supplier qualification; recommend only.
- Finance: integer-cent landed cost, payment/marketplace fees, packaging, acquisition and return allowance; unknown costs block recommendation; minimum 20% contribution margin.
- Market intelligence: licensed/authorized pricing sources, sold versus asking price, freshness and provenance; recommend price changes only.
- Inventory: canonical SKU, card image identification with confidence and human verification, grading/certification checks, reservations, channel reconciliation; no automatic listing writes in pilot.
- Growth: first-party acquisition and conversion metrics, campaign drafts and attribution; no ad spend.
- Fulfillment: verified paid orders, stock and shipment exception detection, supplier-direct feasibility; no order mutation or payment.
- Communications: authorized inbox metadata, draft responses, no automatic sends; external content is untrusted.
- Retention: consent-aware customer segmentation and repeat-purchase suggestions; no unsolicited sending.
- Operations: durable task deduplication, leases, bounded retries, pause, approval and evidence gates; no fabricated completion.

## Delivery gates
1. Wire task store to authenticated preview API and mobile queue; grant least privilege; test reload, owner isolation, duplicates and pause.
2. Implement durable event dispatch, bounded claims/retries and evidence-backed results; test concurrency, failure, idempotency and shutdown.
3. Connect one authorized read-only supplier/market source to deterministic margin screening. Verify source and real results before enabling scheduled runs.
4. Connect read-only stock, order and analytics sources, then vision and communications/retention. Keep credentials server-side and out of logs.
5. Test full build, owner and non-owner access, budget limits and end-to-end workflows. Measure hours saved and contribution margin. No production promotion until verified.
6. Separately approve action scopes for purchases, listings, messaging, refunds and fulfillment. Default deny.

## Checkpoint
Isolated Neon schema includes runs, events, tasks, controls. Task adapter committed at 8b63fab4eaf54afe0329f103e3794e814d75a6ad; not yet wired or tested end-to-end. Existing manual profitability and supplier tools are not autonomous. No claim of active scheduling or completed agents.
