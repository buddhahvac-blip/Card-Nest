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

## Video pilot and competitive workflow research (December 8, 2026)

Research source: Whatnot's [buying guide](https://help.whatnot.com/hc/en-us/articles/360061194792-How-to-buy-on-Whatnot), [live bidding](https://help.whatnot.com/hc/en-us/articles/14932924544141-Bid-on-an-item-during-a-show), [auction settings](https://help.whatnot.com/hc/en-us/articles/9779931101837-Start-an-auction-during-your-show), [listing pinning](https://help.whatnot.com/hc/en-us/articles/47956550101645-Pinning-a-product-during-a-live-show), [show scheduling](https://help.whatnot.com/hc/en-us/articles/9778927885581-Schedule-edit-and-start-a-show), [seller controls](https://help.whatnot.com/hc/en-us/articles/23951958152461-Show-management-for-sellers), [OBS](https://help.whatnot.com/hc/en-us/articles/5497980244749-Using-OBS-with-your-Livestream), [moderation](https://help.whatnot.com/hc/en-us/articles/6212550318477-Moderator-Guidelines), [buyer controls](https://help.whatnot.com/hc/en-us/articles/41633425532557-Manage-your-Whatnot-experience-with-Account-Controls), [rehearsal](https://help.whatnot.com/hc/en-us/articles/23432199794445-Practice-going-live-with-Rehearsal-Mode).

Workflow target: enter a show via an invitation or scheduled listing, video-first mobile stage, clear featured physical item, one explicit practice bid or claim, visible server countdown, running order, confirmed result, and separate order history after real payments launch. Distinct NestRune gold/teal theme, original layout, text and branding. Keep the next features separate: opt-in timed extensions (existing pilot is fixed deadline), show bookmarks/reminders, moderated chat and report/block, inventory-backed checkout, shipping consolidation, and seller metrics. No giveaway, purchase-linked random mechanism, or public marketplace during this pilot.

Video architecture: direct browser WebRTC negotiation with no paid infrastructure, following [MDN's signaling overview](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Signaling_and_video_calling) and [connectivity guide](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity). Host explicitly chooses camera and optional microphone; only verified room participants may request receive-only connections. Maximum three viewers; no external STUN/TURN server in this pilot. Local Wi-Fi is the test target, not internet-wide scale. Browser-to-browser media is not recorded. SDP may reveal network information to authorized peers; only share rooms with trusted testers. Session descriptions are not returned to unrelated viewers and leases expire after 30 seconds; scoped cleanup occurs on room video requests. Add proactive expired SDP cleanup before broader launch.

Future production options: [Amazon IVS real-time stages](https://docs.aws.amazon.com/ivs/latest/RealTimeUserGuide/what-is.html) for managed low-latency publishing/subscribing and [Cloudflare Stream WebRTC](https://developers.cloudflare.com/stream/webrtc/) for managed one-to-many WHIP/WHEP. Both require account, cost, network/authorization, and mobile playback review. Neither has been provisioned. AWS cites sub-300ms capability; Cloudflare cites subsecond delivery, not guarantees for Hatch Foil. Test bid timing independently of video latency.

Deploy boundary: additive migration drizzle/0015_live_video_pilot.sql on isolated test DB only. Both HATCH_FOIL_PRACTICE_ENABLED and HATCH_FOIL_VIDEO_PILOT_ENABLED must be true for video. No production migrations or env flags changed. Before a closed real-device test, run migration on isolated test DB, confirm verified testers, and test a host and viewer on separate accounts in the same network. Check permissions, phone orientation, stop/suspend, loss of connection, and audio. Public broadcasts, paid orders, and shipping remain off.

## Collector discovery and moderated interaction milestone

- A dedicated /live discovery page introduces Hatch Foil in our original visual style, has mobile-first collector links, an honest coming-soon state, first-show schedule placeholder (no invented dates), and free beta access. The homepage connects visitors to it. Canonical and social metadata plus the sitemap entry prepare discovery without changing existing indexing/name-clearance gates. /live/studio and /live/practice retain noindex and are not listed in the sitemap. Do not promote private links.
- The shared practice room now includes a collector lounge. For this family-aware early stage, only allowlisted preset collector questions, reactions and host announcements are permitted: no arbitrary text, profiles, personal information, links or direct messages. Host must explicitly open interaction during an active room; can pause, hide messages, mute/unmute collectors and receive distinct reports. Room pseudonyms are randomized, raw identifiers and reporter identities are not returned, messages are room-scoped, rate limited and bounded. Viewer history disappears on end; host retains bounded moderation history. Review retention, reporting escalation and adult eligibility before broader free-text chat.
- Apply additive 0016_live_chat_pilot.sql only to isolated test DB. Chat requires HATCH_FOIL_PRACTICE_ENABLED and HATCH_FOIL_CHAT_PILOT_ENABLED; default off. No production flags, indexing approvals, signups, payments or broadcasts changed.
- Next visitor acquisition milestone: get the existing public signup and free-pack journey tested end to end, verify inventory before any online sales, test real-device streams and mobile accessibility, then conduct a Hatch Foil-only scheduled soft launch with an approved show listing and shareable link. Measure visits to /live, beta starts, completed registrations, pack claims and returning collectors with privacy-reviewed event collection; do not fabricate attendance, dates, conversions or reviews. Review organic search indexing gate and share previews before public promotion.

## Corrected product direction — a multi-seller marketplace

Hatch Foil Live is the marketplace, not merely Hatch Foil's own channel. Hatch Foil may host the first approved rehearsal but independent streamers and shops are first-class participants. The platform should ultimately have a searchable show directory, independent seller storefronts/profiles, upcoming scheduled shows, follows/bookmarks and opt-in reminders, seller-specific listings and inventory, host tools, buyer orders, transparent platform fees, payment processor marketplace verification, individual payouts, refunds/disputes, shipping and platform-wide moderation. Do not build these by giving sellers administrator access or pooling seller inventory or funds.

- First marketplace foundation: /live/sellers for adult self-attested verified-beta applicants, unique channel brand names, category, pending/approved/declined/suspended state, and platform-staff-only review. Adult attestation and rehearsal approval are not identity, age, business or payment verification.
- Approved sellers independently create and manage their own private rehearsal rooms, queue their own practice lots, operate video and moderated interaction without administrator access. Room owner boundaries remain enforced. Each seller sees only their own rooms; no public listing of private invitations. Platform suspension revokes host access, ends that seller's current practice shows, and removes their signaling sessions. Review transitions are recorded.
- Requires additive 0017_live_sellers.sql after prior rehearsal/video/chat migrations on isolated DB and HATCH_FOIL_SELLER_PILOT_ENABLED alongside practice flag. Still disabled by default; no actual seller onboarding in production, no public video, no purchases, fees or payouts. Public discovery copy reflects multi-seller direction, not a false claim that the marketplace is open.
- Next build: platform-visible scheduled shows, public-facing approved seller profiles and filtered discovery feed, private practice-to-public review boundary, real-device video and scaled broadcast provider. Keep real-money integration deferred per owner's instruction. Later, verify payments, seller onboarding and fulfillment separately.

## Multi-seller show discovery and free-pack entry

- /live/discover provides a distinct verified-beta directory of approved upcoming practice show listings, category and text filters, individual channel names, local time display and persistent per-account bookmarks. Approved independent sellers or platform hosts submit listings; staff review is required before visibility. Sellers own and cancel their own listings; staff can cancel listings and seller suspensions remove them from discovery. Reapproval requires new listing submission. No fabricated active shows or audience counts; no private room invitation exposed, no live feed or automatic reminders yet.
- 0018_live_discovery.sql additive after earlier rehearsal/seller migrations; HATCH_FOIL_DISCOVERY_PILOT_ENABLED required along with seller/practice flags. Disabled by default. No public production changes or real broadcasts/payment activation.
- Hatch Foil discovery and the beta join page now link directly to the free packs section and signup includes the existing pack return route. Real new-user registration, actual claim persistence and commercial/public launch still require testing in a safe environment; all existing registration/pack/payment gates preserved. Prioritize these checks before inviting public audiences.
