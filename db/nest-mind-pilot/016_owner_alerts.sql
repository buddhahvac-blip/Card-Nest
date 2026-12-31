-- Isolated owner notification inbox. No public store or customer data.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.owner_alerts (
 owner_id text NOT NULL, alert_id uuid NOT NULL DEFAULT gen_random_uuid(), evidence_key text NOT NULL CHECK(evidence_key ~ '^[a-f0-9]{64}$'),
 category text NOT NULL CHECK(category IN ('supplier','pricing','finance','inventory','marketing','operations','test')),
 priority text NOT NULL CHECK(priority IN ('important','review','info')), title text NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
 summary text NOT NULL CHECK(length(summary) BETWEEN 1 AND 600),
 created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz,
 dispatch_hash text CHECK(dispatch_hash ~ '^[a-f0-9]{64}$'), dispatch_expires timestamptz, dispatched_at timestamptz,
 PRIMARY KEY(owner_id,alert_id), UNIQUE(owner_id,evidence_key)
);
CREATE TABLE IF NOT EXISTS nest_mind_pilot.owner_alert_pairings (
 owner_id text NOT NULL, code_hash text PRIMARY KEY CHECK(code_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, consumed_at timestamptz
);
CREATE TABLE IF NOT EXISTS nest_mind_pilot.owner_alert_devices (
 owner_id text NOT NULL, device_id uuid NOT NULL DEFAULT gen_random_uuid(), token_hash text UNIQUE NOT NULL CHECK(token_hash ~ '^[a-f0-9]{64}$'),
 subscription jsonb NOT NULL CHECK(jsonb_typeof(subscription)='object'), created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz,
 PRIMARY KEY(owner_id,device_id)
);
REVOKE ALL ON nest_mind_pilot.owner_alerts,nest_mind_pilot.owner_alert_pairings,nest_mind_pilot.owner_alert_devices FROM PUBLIC;
GRANT SELECT(owner_id,alert_id,category,priority,title,summary,created_at,reviewed_at) ON nest_mind_pilot.owner_alerts TO nest_mind_app;
GRANT UPDATE(reviewed_at) ON nest_mind_pilot.owner_alerts TO nest_mind_app;
GRANT INSERT(owner_id,code_hash,expires_at) ON nest_mind_pilot.owner_alert_pairings TO nest_mind_app;
GRANT SELECT(owner_id,device_id,created_at,revoked_at) ON nest_mind_pilot.owner_alert_devices TO nest_mind_app;
GRANT UPDATE(revoked_at) ON nest_mind_pilot.owner_alert_devices TO nest_mind_app;
-- Each capability consumes a high-entropy one-time code, and maps only to its owner.
CREATE OR REPLACE FUNCTION nest_mind_pilot.alert_pair(p_code text,p_token text,p_sub jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_owner text;
BEGIN
 IF p_code !~ '^[a-f0-9]{64}$' OR p_token !~ '^[a-f0-9]{64}$' OR jsonb_typeof(p_sub) <> 'object' THEN RETURN false; END IF;
 UPDATE nest_mind_pilot.owner_alert_pairings p SET consumed_at=now()
 WHERE p.code_hash=p_code AND p.consumed_at IS NULL AND p.expires_at>now()
 AND EXISTS(SELECT 1 FROM nest_mind_pilot.controls c WHERE c.owner_id=p.owner_id AND NOT c.paused)
 RETURNING p.owner_id INTO v_owner;
 IF v_owner IS NULL THEN RETURN false; END IF;
 -- Re-enrolling the same endpoint revokes its former device authorizations.
 UPDATE nest_mind_pilot.owner_alert_devices SET revoked_at=now()
 WHERE owner_id=v_owner AND subscription->>'endpoint'=p_sub->>'endpoint' AND revoked_at IS NULL;
 INSERT INTO nest_mind_pilot.owner_alert_devices(owner_id,token_hash,subscription) VALUES(v_owner,p_token,p_sub);
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION nest_mind_pilot.alert_inbox(p_token text)
RETURNS TABLE(alert_id uuid,category text,priority text,title text,summary text,created_at timestamptz,reviewed_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT a.alert_id,a.category,a.priority,a.title,a.summary,a.created_at,a.reviewed_at
 FROM nest_mind_pilot.owner_alert_devices d JOIN nest_mind_pilot.owner_alerts a USING(owner_id)
 WHERE d.token_hash=p_token AND d.revoked_at IS NULL ORDER BY a.created_at DESC LIMIT 50
$$;
CREATE OR REPLACE FUNCTION nest_mind_pilot.alert_device_status(p_token text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS(SELECT 1 FROM nest_mind_pilot.owner_alert_devices d WHERE d.token_hash=p_token AND d.revoked_at IS NULL)
$$;
CREATE OR REPLACE FUNCTION nest_mind_pilot.alert_revoke(p_token text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH r AS (UPDATE nest_mind_pilot.owner_alert_devices SET revoked_at=now() WHERE token_hash=p_token AND revoked_at IS NULL RETURNING 1) SELECT EXISTS(SELECT 1 FROM r)
$$;
CREATE OR REPLACE FUNCTION nest_mind_pilot.alert_mark_read(p_token text,p_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH r AS (UPDATE nest_mind_pilot.owner_alerts a SET reviewed_at=COALESCE(a.reviewed_at,now())
 WHERE a.alert_id=p_id AND EXISTS(SELECT 1 FROM nest_mind_pilot.owner_alert_devices d WHERE d.owner_id=a.owner_id AND d.token_hash=p_token AND d.revoked_at IS NULL)
 RETURNING 1) SELECT EXISTS(SELECT 1 FROM r)
$$;
-- Exactly one push attempt for each short-lived unguessable dispatch capability; inbox persists independently.
CREATE OR REPLACE FUNCTION nest_mind_pilot.alert_claim_dispatch(p_hash text)
RETURNS TABLE(alert_id uuid,device_id uuid,subscription jsonb) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH claimed AS (
 UPDATE nest_mind_pilot.owner_alerts a SET dispatched_at=now()
 WHERE a.dispatch_hash=p_hash AND a.dispatched_at IS NULL AND a.dispatch_expires>now()
 AND EXISTS(SELECT 1 FROM nest_mind_pilot.controls c WHERE c.owner_id=a.owner_id AND NOT c.paused)
 RETURNING a.owner_id,a.alert_id
 ) SELECT c.alert_id,d.device_id,d.subscription FROM claimed c JOIN nest_mind_pilot.owner_alert_devices d USING(owner_id) WHERE d.revoked_at IS NULL
$$;
REVOKE ALL ON FUNCTION nest_mind_pilot.alert_pair(text,text,jsonb),nest_mind_pilot.alert_inbox(text),nest_mind_pilot.alert_device_status(text),nest_mind_pilot.alert_revoke(text),nest_mind_pilot.alert_mark_read(text,uuid),nest_mind_pilot.alert_claim_dispatch(text) FROM PUBLIC;
