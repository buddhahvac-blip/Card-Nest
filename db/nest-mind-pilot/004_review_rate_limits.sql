-- Dedicated Nest Mind preview only; never apply to the live storefront.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.review_rate_limits (
 owner_id text NOT NULL,
 action text NOT NULL CHECK(action IN ('margin','supplier','task','enqueue','run')),
 request_count integer NOT NULL CHECK(request_count BETWEEN 1 AND 100),
 expires_at timestamptz NOT NULL,
 PRIMARY KEY(owner_id,action)
);
REVOKE ALL ON nest_mind_pilot.review_rate_limits FROM PUBLIC;
GRANT SELECT ON nest_mind_pilot.review_rate_limits TO nest_mind_app;
GRANT INSERT (owner_id,action,request_count,expires_at), UPDATE (request_count,expires_at)
ON nest_mind_pilot.review_rate_limits TO nest_mind_app;
