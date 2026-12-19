# Nest Mind Commerce pilot

This isolated pilot adds a founder-only command center and deterministic manual contribution-margin screening. It makes no external calls, uses no model/API budget, and cannot transact, change store data, contact suppliers, send customer communications or alter the game release gate. Agent cards are labeled with their actual implementation state.

## Review gates

- `/admin/nest-mind-commerce`: verified owner only; margin check endpoint also checks owner, validates its body and origin, and rate limits requests.
- `lib/nest-mind-commerce.ts`: integer arithmetic, deny-by-default pilot permissions and explicit non-executability. Tests include boundary values, incomplete evidence, losses and invalid input.
- Local focused tests: `node --import tsx --test tests/nest-mind-commerce.test.ts`. Run the full project tests, typecheck, production build, Guardian gate and preview authentication checks before merge.

## Follow-on engineering roadmap

1. Inspect the latest storefront, analytics and order data contracts; define read-only adapters and permitted source provenance.
2. Add additive, preview-only Neon schema for agent runs, redacted events, evidence, recommendations, usage caps, and approvals. No secrets or customer personal data in logs.
3. Connect a real bounded read-only agent workflow to the persistent activity feed; validate Vercel Workflow/AI SDK compatibility. Enforce deterministic spend limits, deduplication, cancellation and explicit human approval before any external side effects.
4. Implement supplier and competitor benchmarking, first-party acquisition analytics, order exception handling and consent-aware retention. Do not mark a run completed without verified output; no fictitious activity.
5. Evaluate real-world time savings, errors and contribution profit before wider rollout. Preserve all existing Stripe, store and game security settings.

## Supplier comparison milestone

The protected command center now compares two owner-entered quotes for one exact product, quantity and common projected revenue. The server ranks only verified, fully costed offers at or above the 20% margin target. Quotes more than 30 days old, invalid or from the future require review; the cutoff is a conservative initial pilot rule, not supplier-provided validity. No automated supplier verification, supplier communications, model use, persistence or purchase occurs. The review is ephemeral. The current first-party analytics are digital-game engagement signals, not measured physical-store sales. A physical retail source and isolated durable run schema remain to be connected and verified. Access uses the existing verified studio admin/founder role boundary.

## Durable activity pilot

The activity schema is in `db/nest-mind-pilot/001_activity.sql`; it intentionally does not auto-run with the storefront's Drizzle migrations. Execute it only against a dedicated Neon preview branch after confirming the endpoint. Use a restricted application role with schema USAGE, INSERT and SELECT only on the pilot tables. Do not reuse the store or unrelated QA database. Configure only preview-branch Vercel variables: `NEST_MIND_ACTIVITY_ENABLED=true`, `NEST_MIND_ACTIVITY_DATABASE_URL`, and `NEST_MIND_ACTIVITY_EXPECTED_HOST` (exact hostname). The code refuses production, an absent setting, an unpinned host, and a hostname matching the main application database. Never put connection credentials in Git. The activity feed records only completed manual reviews, redacted decision counts/margin, an opaque owner identifier and request UUID. Atomic events and per-owner request IDs prevent duplicate completion records. No failed-run tracking, approvals, model calls, scheduling, or autonomous writes yet. Unconnected previews accurately report disabled; no automatic migration, database creation, or production data change occurs.
