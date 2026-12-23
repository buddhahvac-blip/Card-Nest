# Nest Mind — resume here (December 20, 2026 HST)

Resume phrase: **Continue Nest Mind from the Operations Manager checkpoint.**  
Repository: buddhahvac-blip/Card-Nest; branch `nest-mind-commerce-pilot`; draft PR #73. Never merge or deploy production merely to resume.

## Verified work
- The original owner's separate iPhone PWA source (13 files) was recovered and hash-verified; the owner has the original-source backup in Library. The installed app and store are unchanged.
- Protected owner-feed preview: https://nestrune-owner-feed-m2ap8gcyh-buddhahvac-3696.vercel.app (Finance, Traffic, Nest Mind, App settings). Its Nest Mind link targets the earlier sign-in-fix preview; that build was READY, but verified owner sign-in has not been end-to-end tested. Update the link after a new candidate is verified, not before.
- Two manual specialist tools: compare 2–10 owner-provided supplier offers and evaluate contribution margin. Dedicated activity database remains unconnected.
- Operations foundation: `lib/nest-mind-operations.ts` plans a bounded queue from supplied metadata, prioritizes order/payment exceptions, deduplicates, holds conflicting evidence, pauses and caps work. Inventory compares exact SKU counts using verified, recent evidence (initial 24-hour rule). Communications routes classified metadata but has no inbox or send access. No AI model, scheduler, live job, or external side effect here.
- Tests: `tests/nest-mind-operations.test.ts` — six new focused checks passed locally in Node 24 using native type stripping with a temporary import-extension adjustment; full repository tests/build still pending verification. Specialist registry and owner-only agent cards label the new roles as Foundation built, never running.
- Implementation commits through 4e304893bd9f8a7c8effee35114913d8b26a3436. Do not assume this checkpoint's own commit is identical to the head; check GitHub and Vercel.

## Next steps — do these in order
1. Verify latest pilot deployment, full test results, owner sign-in and non-owner denial. Do not weaken auth. Check private iPhone preview link, avoid altering production.
2. Provision isolated Neon preview schema and restricted role; see `db/nest-mind-pilot/001_activity.sql` and `docs/NEST_MIND_COMMERCE_PILOT.md`. No production migration. Add durable tasks, evidence, budget reservations, approval queue and idempotency; log redacted summaries only.
3. Connect one bounded read-only workflow (supplier research or verified order exceptions) to the operations plan and activity records. Test source integrity, expiry, pause, retry, cost ceilings, and duplicates across runs. Do not mark tasks completed without real evidence.
4. Connect read-only stock and catalog evidence; route authorized inbox metadata. Nothing sends, buys, changes a listing, alters payment or fulfills an order until independently tested and explicitly authorized.
5. Make the central Operations Manager's consolidated review queue visible on iPhone. Measure manual time saved (75% target, not achieved), 20% contribution margin target, and errors before wider rollout.

## Non-negotiable constraints
Founder-only, no new spending without approval, no credentials or customer personal information in logs, no production or game/checkout changes. Existing Guardian Enforcer remains separate; enforce the pilot's deny-by-default policy. Use real observed progress only.

## Continuation — Operations Review workspace
- Full Vercel build exposed a strict TypeScript narrowing issue in `planOperations`; corrected in commit `3f72e379710de5e8e99412c1ae29bd3e7e59d946`. Earlier local tests did not check TypeScript types. New builds are pending.
- Owner-only AI Agents view now includes `operations-review.tsx`: owner-entered non-personal references, manual verification, bounded/deduplicated prioritization, specialist routing, session pause/resume and clear. No job execution or persistence; page reload clears the work plan. It is reachable from Overview → Organize work. Latest UI/style commit `3f40d146a59443db2029a05c4d23ac8e2fb75ae9`.
- Neon account is on Free and has four existing projects for store and independent QA. No dedicated Nest Mind project exists. Asked the founder to authorize a separate project within the existing free allowance before provisioning. Do not reuse store or unrelated QA databases or upgrade paid plan. Once authorized, verify free limits, provision an isolated database, apply the checked-in activity migration, use restricted credentials, and verify actual authenticated writes and reads in preview.
