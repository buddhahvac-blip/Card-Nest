# Meridian reasoning pilot

The first candidate AI workflow ranks verified business evidence gaps. The verified owner's same-origin POST to `/api/admin/nest-mind-commerce/reasoning` accepts an empty JSON object. It honors isolated preview storage, the existing owner pause and the shared execution rate limiter. No customer, supplier, authentication or payment records are sent to the gateway; only five aggregate counts and fixed allowed action IDs.

The pilot uses GPT-5 mini through Vercel AI Gateway, with one request, low reasoning effort, a 1024 completion-token ceiling, no tools, and a 15-second timeout. The response must contain the complete permutation of allowed IDs. All labels and authority flags are determined by code. If the provider is disabled, unavailable or emits invalid output, return the deterministic review order and explicitly label it as such.

## Activation checklist (not completed)

- Review and merge only into the isolated pilot branch. Verify full build, typecheck, owner access and unauthorized denial in preview.
- Configure a dedicated, owner-approved gateway spend limit; verify its enforcement. Do not reuse a general budget or production credentials. The gateway budget read returned 403 during development.
- Before enabling paid calls, add durable per-owner model usage audit and daily admission limits; verify concurrency and emergency-pause behavior. The shared per-minute limiter is not a monetary cap.
- Only after those checks: set the branch-scoped `NEST_MIND_REASONING_ENABLED` and `NEST_MIND_REASONING_BUDGET_CONFIRMED` to true, and confirm valid gateway authentication. Both default to disabled. Never set them for production.
- Run one real, bounded model request and verify returned model, usage, response, and audit. Then add the result to the owner UI and test on mobile.

The focused tests use a simulated gateway. The adapter is not a trained specialist model or a general conversational manager, and no full end-to-end deployment or real model call is claimed.
