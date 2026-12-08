# NestRune commercial readiness and Hatch Foil Live — 2026-12-08

## Verification snapshot

- Public homepage and both physical collector catalogs are reachable. The Pokémon and One Piece pages explicitly accept inquiries, not checkout. Their stock references are dated November 2 and require reconfirmation following the December 5 event.
- Production `GET /api/health` responded successfully with a connected database and 369 catalog records.
- Production `GET /api/catalog` returned `paymentsEnabled: false`, `paymentMode: live`, four preview-only packs (1 / 3 / 5 / 7 cards), each with 77 drop entries, and 1,599 of 1,600 Common preview awards remaining. The homepage still advertises the original 21-card pool; reconcile copy with actual eligible pool, including approved art, before changing claims.
- `/auth` responds 200; this is not proof a new customer can register. Auth POST and user-session code enforce `PUBLIC_SIGNUPS_ENABLED`. Whether this flag is enabled in production and whether the full claim works for a new account require verification.
- `/live` returned 404 at audit time. No actual streaming, auctions, physical checkout or inventory orders are present in the reviewed main branch.
- Existing checkout accepts digital pack IDs only. Do not repurpose pack entitlements, randomized packs, Stripe webhooks or digital card ownership for physical orders.

## Workstream A — customer purchases

**Launch narrowly with direct sales of known physical products.** Keep digital randomized purchases closed until separate commercial, platform, family and product safeguards receive review.

1. Recount on-hand inventory and reconcile consignment ownership, quantities, exact item photos, condition, cost, approved sale price and fulfillment readiness. Archive unavailable listings; do not use market reference as a checkout price.
2. Create separate physical SKUs, inventory reservations with expiry, orders, line items, shipping/tax snapshots, tracking, returns and seller settlement records. One inventory ledger serves storefront and live shows.
3. Use hosted payment checkout; derive amounts and shipping from server-side snapshots, not browser inputs. Fulfillment only after signature-verified, idempotent payment confirmation. Handle declines, cancellation, duplicate events, refund, chargeback and concurrency. Never oversell; order and reservation mutations must be transactional.
4. Confirm seller identity, processor account readiness, shipping regions including Hawaiʻi, tax handling, return/refund terms and support. Follow existing launch approval gates. Sandbox checks before enabling real money. No policy flags flipped by this feature.
5. Customer path: Shop → verified in-stock item → cart → shipping/tax total → checkout → order receipt → tracking; separate digital collection from physical order history.

## Workstream B — first free pack

- Route free beta visitors directly to sign-up, then let eligible accounts claim their welcome pack from My Nest. Clearly separate a saved opening from an animation-only preview.
- Verify approved registration/eligibility flow, trusted origin, email delivery, authentication, catalog API, available drop pool and supply. Do not bypass registration or family/privacy rules.
- Existing grant keys and locked open transaction protect against repeated claims and duplicate award creation. Cover real new account, already-claimed, retry after interrupted reveal, refresh, sign-out/in, another device, expired session, cross-user access and supply exhaustion.
- Show available, already claimed and unavailable states with honest error recovery. Keep the opening result persisted before reveal begins. Make free terms explicit: digital, no cash value, limits apply, no purchase required.
- Align visible pool count with eligible database-backed drops; never advertise unreleased cards.

## Workstream C — Hatch Foil Live

A distinct NestRune dark teal and gold live commerce studio, not a reproduction of another marketplace. Hatch Foil is the initial first-party seller; no third-party seller onboarding initially.

### Release stages

1. **Rehearsal** (no payments or broadcasts): prepare a show, add explicitly named physical items to a running order, preview host camera locally, rehearse fixed-price and auction stages. Label simulated behavior unambiguously. No fabricated inventory, viewers or real bids.
2. **Closed streaming test**: choose and configure a low-latency video provider with OBS/RTMP ingest and browser playback. Protect host credentials server-side. Test reconnect, dropped connections, clock synchronization and accessible mobile playback. Cost and processor obligations require review before activating paid services.
3. **First-party commerce beta**: real inventory-backed fixed-price lots first. Server-authoritative lot/stock/order state, authenticated checkout, support, shipping and fulfillment. Adults-only purchasing until eligibility policies are reviewed. Enable the commercial gates only after approval.
4. **Auctions**: authenticated verified eligible participants; server-side timestamps and monotonic event sequence; minimum bids; transactional concurrency and idempotency; disclosed close/extension rules and binding order terms; winner payment handling without undisclosed charges or payment before verification. Use rehearsals, duplicate bids and close-race tests. No chance-based paid raffle, wheel, mystery spot or randomized payout.
5. **Community**: moderated chat with rate limiting, report/block, restricted personal information and host moderation; no open child chat. Add reminders/notifications opt-in.
6. **Marketplace** (later): verified seller onboarding, payment processor marketplace approval, seller agreements, payout/fee disclosure, counterfeit/condition disputes, chargeback responsibilities and tax/reporting review. Do not build third-party payouts into the first-party checkout shortcut.

### Live launch criteria

- Mobile viewers clearly distinguish offline, scheduled, genuinely live, ended and disconnected.
- Stream/video failure never changes auction authority; all bid decisions are on server time and recorded.
- A physical unit cannot be sold simultaneously through shop and show. Unpaid reservations expire safely; a paid order cannot be reopened or sold twice.
- Hosts can pause/end a sale without erasing recorded bids or orders. Staff-only operations have authentication and audit logs.
- All monetary flows remain disabled until production commerce gates and payment verification are satisfied.
- The digital beta and public retail pages continue to function unchanged.

## Shared practice milestone

- The release-based branch includes the local studio plus /live/practice for link-only rooms, verified beta participant access, founder-only room creation, a host running order, timed practice auctions and fixed-price practice claims.
- Rooms and bids use isolated additive tables in drizzle/0014_live_rehearsals.sql. Apply only to an isolated database using the reviewed migration procedure; the legacy migration journal is intentionally incomplete. Set HATCH_FOIL_PRACTICE_ENABLED=true only in the isolated preview. Defaults to disabled. No production DB or environment changes.
- Host creates a room, shares its UUID invitation with verified testers, queues exact items, starts and features one lot at a time. Viewers refresh room state about every three seconds. Server time and a locked room transaction govern expiry, minimum increments, fixed-price claim exclusivity, duplicate request handling and host-only moderation. The host may pass a lot or end the room; past bid records remain. No payment, real reservation, or shipping record is created. No participant identity is displayed.
- This is a low-volume authenticated rehearsal, not a production auction system. The room link is a bearer invitation for verified beta users; there is no public room index, per-invite revocation, chat, actual viewer video, or externally provisioned broadcast service. Do not share test links publicly. Broadcast integration and mobile network tests, chat safety, inventory reservation and payment remain distinct future stages.
