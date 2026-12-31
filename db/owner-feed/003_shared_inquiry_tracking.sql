-- Add aggregate-only reporting for new public page/click/referral events and older collector metrics.
-- Preserve original view columns and grants, with no customer/session details exposed.
CREATE OR REPLACE VIEW owner_feed.daily AS
 SELECT day,event,dimension,sum(count)::bigint AS count
 FROM cardnest_v1.analytics_daily
 WHERE day>=((CURRENT_DATE-29)::text)
 AND ((event='visit' AND (dimension='' OR dimension ~ '^(page|click|source)-[a-z0-9-]{1,60}$'))
 OR (event='pack-preview' AND dimension IN ('hatchling','nest','guardian','royal'))
 OR (event='page-view' AND dimension IN ('home','pokemon-collectibles','one-piece-collectibles','retail-partners','shop','rune-dungeon','team-campaign','play','season-one','showcase','albums','digital-card-game','guides','guardian-cards','themes','about','join','beta','live','live-discover'))
 OR (event='storefront-click' AND dimension IN ('open-pokemon-shop','open-one-piece-shop','open-retail-partners','open-digital-shop','pokemon-contact','pokemon-request','one-piece-contact','one-piece-request','retail-contact'))
 OR (event='traffic-source' AND dimension IN ('direct-unknown','internal','google','bing','yahoo','facebook','instagram','tiktok','youtube','reddit','whatnot','other-external')))
 GROUP BY day,event,dimension
 UNION ALL
 SELECT (created AT TIME ZONE 'UTC')::date::text AS day,
 CASE kind WHEN 'collector-shop-visit' THEN 'legacy-shop-entry' WHEN 'collector-shop-contact' THEN 'legacy-shop-contact' ELSE 'legacy-shop-inquiry' END AS event,
 'pokemon-collectibles'::text AS dimension,count(*)::bigint AS count
 FROM cardnest_v1.security_events
 WHERE created>=(CURRENT_DATE-29)::timestamp AT TIME ZONE 'UTC'
 AND kind IN ('collector-shop-visit','collector-shop-contact','collector-shop-inquiry')
 GROUP BY (created AT TIME ZONE 'UTC')::date,kind;
