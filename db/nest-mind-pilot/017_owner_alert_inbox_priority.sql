-- Private owner inbox: prioritize unreviewed customer inquiries and recommendations.
-- Changes read order only. Keeps all stored records, pairing checks, grants and dispatch behavior.
CREATE OR REPLACE FUNCTION nest_mind_pilot.alert_inbox(p_token text)
RETURNS TABLE(alert_id uuid,category text,priority text,title text,summary text,created_at timestamptz,reviewed_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT a.alert_id,a.category,a.priority,a.title,a.summary,a.created_at,a.reviewed_at
 FROM nest_mind_pilot.owner_alert_devices d JOIN nest_mind_pilot.owner_alerts a USING(owner_id)
 WHERE d.token_hash=p_token AND d.revoked_at IS NULL
 ORDER BY CASE
  WHEN a.reviewed_at IS NOT NULL THEN 4
  WHEN a.category='operations' AND a.title ~* '(^|[^[:alnum:]_])((purchase|customer) inquir(y|ies)|quote requests?)([^[:alnum:]_]|$)' THEN 0
  WHEN a.priority='important' THEN 1
  WHEN a.priority='review' THEN 2
  ELSE 3
 END, a.created_at DESC, a.alert_id DESC LIMIT 50
$$;
-- Replacing the routine retains existing function grants; never widen them.
REVOKE ALL ON FUNCTION nest_mind_pilot.alert_inbox(text) FROM PUBLIC;
