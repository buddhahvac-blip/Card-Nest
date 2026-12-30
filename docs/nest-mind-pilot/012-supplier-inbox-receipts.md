# Supplier inbox evidence bridge (isolated pilot)

This is an owner-bound, review-only integration. It does not grant purchase, payment, email-send, inventory-edit or production privileges.

## Scope and data flow

1. Meridian Supplier Radar verifies the CardNest Support mailbox using a Gmail read-only OAuth credential, then searches its approved supplier domains.
2. Only explicit exact-product quote evidence is extracted. Unknown price, quantity, shipping, expiry, fees and revenue remain unknown. Test executions are labelled synthetic and must not produce an ingestible receipt.
3. The final report's `supplierInboxReceipt` contains version 1, the n8n execution ID, an observation timestamp, a bounded matched-message count, and normalized candidates. No raw email body, subject or sender address is accepted by the server. The server maps approved URLs to SKU codes and hashes message identifiers.
4. The isolated pilot records an immutable run receipt and new quote drafts, with deduplicated `needs-evidence` review tasks. A missing owner pause setting or a paused owner fails closed. There is no purchase or message execution.
5. The private, verified-owner Suppliers view can refresh the receipt and draft lists.

## Deployment and activation gates

- Apply `db/nest-mind-pilot/012_supplier_inbox_receipts.sql` only to the separately identified isolated pilot database. Never apply it to the live CardNest projects.
- Deploy only the isolated `nest-mind-commerce-pilot` preview branch, following owner review. The endpoint stays disabled by default.
- In the isolated Vercel preview environment only, a separately approved setup must bind a dedicated 32-character-or-longer secret and verified owner ID via `NEST_MIND_SUPPLIER_INGEST_SECRET`, `NEST_MIND_SUPPLIER_INGEST_OWNER_ID`, and explicit opt-in `NEST_MIND_SUPPLIER_INGEST_ENABLED=true`. Existing preview/isolated storage gates remain required. Do not reuse a cron secret, include a secret in workflow JSON, or grant a production connection.
- After this setup, the n8n send node must use a dedicated secure Header Auth or Bearer credential, send only the normalized receipt to the exact isolated preview endpoint `/api/internal/nest-mind-supplier-inbox`, and remain manual/unpublished until an owner-approved end-to-end test. No supplier web scraping or paid inference should be enabled as a side effect.
- Verify a genuine empty-inbox receipt first. Then verify a real quote as it becomes available; missing evidence must remain in review. Never send synthetic data to the isolated running database. Repeat a test only under owner approval, with all external nodes pinned and synthetic ingestion disabled.

The local SQL integration tests cover pause, owner isolation, exact SKU mapping, rejection of unexpected fields, immutable receipt deduplication, and review-only task creation.
