-- DRAFT: apply only to reviewed isolated NestMind database, never storefront.
-- Before approval, no role, credential, queue, or workflow is installed.
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='meridian_assistant_worker') THEN
 CREATE ROLE meridian_assistant_worker NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA nest_mind_pilot TO meridian_assistant_worker;
CREATE TABLE IF NOT EXISTS nest_mind_pilot.assistant_workers(
 owner_id text NOT NULL, worker_hash text PRIMARY KEY CHECK(worker_hash ~ '^[a-f0-9]{64}$'),
 revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS nest_mind_pilot.assistant_jobs(
 owner_id text NOT NULL, request_id uuid NOT NULL,
 intent text NOT NULL CHECK(intent IN ('prioritize-alerts','review-suppliers','draft-next-steps')),
 alert_id uuid, source text NOT NULL CHECK(source IN ('manual','suggested')), approved_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','completed','blocked')),
 created_at timestamptz NOT NULL DEFAULT now(), lease uuid, worker_hash text,
 lease_expires timestamptz, completed_at timestamptz,
 evidence jsonb, answer text CHECK(length(answer)<=6000),
 PRIMARY KEY(owner_id,request_id)
);
REVOKE ALL ON nest_mind_pilot.assistant_workers,nest_mind_pilot.assistant_jobs FROM PUBLIC,nest_mind_app,meridian_assistant_worker;

-- Suggestions are derived, not runnable jobs. Only explicit owner approval creates a job.
CREATE OR REPLACE FUNCTION nest_mind_pilot.assistant_suggestions(p_owner text)
RETURNS TABLE(alert_id uuid,category text,priority text,created_at timestamptz,kind text,intent text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT a.alert_id,a.category,a.priority,a.created_at,
 CASE WHEN a.category='operations' AND a.title ~* 'customer inquiry|customer inquiries|purchase inquiry|purchase inquiries|quote request|quote requests' THEN 'customer-inquiry' ELSE 'business-review' END,
 CASE WHEN a.category='supplier' THEN 'review-suppliers' ELSE 'draft-next-steps' END
 FROM nest_mind_pilot.owner_alerts a
 WHERE a.owner_id=p_owner AND a.reviewed_at IS NULL AND a.priority IN ('important','review') AND a.category<>'test'
 AND NOT EXISTS(SELECT 1 FROM nest_mind_pilot.assistant_jobs j WHERE j.owner_id=a.owner_id AND j.alert_id=a.alert_id AND j.intent=CASE WHEN a.category='supplier' THEN 'review-suppliers' ELSE 'draft-next-steps' END AND
   (j.status='completed' OR (j.status='queued' AND j.created_at>now()-interval '1 hour') OR (j.status='running' AND j.lease_expires>now())))
 ORDER BY CASE WHEN a.category='operations' AND a.title ~* 'customer inquiry|customer inquiries|purchase inquiry|purchase inquiries|quote request|quote requests' THEN 0 WHEN a.priority='important' THEN 1 ELSE 2 END,a.created_at DESC LIMIT 20
$$;
CREATE OR REPLACE FUNCTION nest_mind_pilot.assistant_enqueue(p_owner text,p_id uuid,p_intent text,p_alert uuid,p_approved boolean,p_source text)
RETURNS TABLE(request_id uuid,status text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_approved IS DISTINCT FROM true OR p_source NOT IN ('manual','suggested') OR p_intent NOT IN ('prioritize-alerts','review-suppliers','draft-next-steps') THEN RETURN; END IF;
 PERFORM 1 FROM nest_mind_pilot.controls c WHERE c.owner_id=p_owner AND NOT c.paused FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 IF p_alert IS NOT NULL AND NOT EXISTS(SELECT 1 FROM nest_mind_pilot.owner_alerts a WHERE a.owner_id=p_owner AND a.alert_id=p_alert) THEN RETURN; END IF;
 IF p_source='suggested' THEN
  IF p_alert IS NULL THEN RETURN; END IF;
  RETURN QUERY SELECT j.request_id,j.status FROM nest_mind_pilot.assistant_jobs j WHERE j.owner_id=p_owner AND j.alert_id=p_alert AND j.intent=p_intent AND (j.status='completed' OR (j.status='queued' AND j.created_at>now()-interval '1 hour') OR (j.status='running' AND j.lease_expires>now())) ORDER BY j.created_at DESC LIMIT 1;
  IF FOUND THEN RETURN; END IF;
  IF NOT EXISTS(SELECT 1 FROM nest_mind_pilot.assistant_suggestions(p_owner) s WHERE s.alert_id=p_alert AND s.intent=p_intent) THEN RETURN; END IF;
 END IF;
 IF (SELECT count(*) FROM nest_mind_pilot.assistant_jobs j WHERE j.owner_id=p_owner AND j.status IN ('queued','running') AND j.created_at>now()-interval '1 hour')>=20 THEN RETURN; END IF;
 INSERT INTO nest_mind_pilot.assistant_jobs(owner_id,request_id,intent,alert_id,source)
 VALUES(p_owner,p_id,p_intent,p_alert,p_source) ON CONFLICT ON CONSTRAINT assistant_jobs_pkey DO NOTHING;
 RETURN QUERY SELECT j.request_id,j.status FROM nest_mind_pilot.assistant_jobs j WHERE j.owner_id=p_owner AND j.request_id=p_id AND j.intent=p_intent AND j.alert_id IS NOT DISTINCT FROM p_alert AND j.source=p_source;
END $$;

CREATE OR REPLACE FUNCTION nest_mind_pilot.assistant_list(p_owner text)
RETURNS TABLE(request_id uuid,intent text,alert_id uuid,source text,status text,created_at timestamptz,completed_at timestamptz,evidence jsonb,answer text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT j.request_id,j.intent,j.alert_id,j.source,CASE WHEN j.status='queued' AND j.created_at<=now()-interval '1 hour' THEN 'blocked' WHEN j.status='running' AND j.lease_expires<=now() THEN 'blocked' ELSE j.status END,j.created_at,j.completed_at,j.evidence,j.answer
 FROM nest_mind_pilot.assistant_jobs j WHERE j.owner_id=p_owner ORDER BY j.created_at DESC,j.request_id DESC LIMIT 30
$$;

-- Worker can only claim its registered owner's next bounded job; no owner identifiers, names, contacts, arbitrary text, raw alerts or raw source URLs depart.
CREATE OR REPLACE FUNCTION nest_mind_pilot.assistant_claim(p_worker text)
RETURNS TABLE(request_id uuid,lease uuid,intent text,evidence jsonb) LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE w_owner text; j_id uuid; j_lease uuid; j_intent text; j_alert uuid; snapshot jsonb;
BEGIN
 SELECT w.owner_id INTO w_owner FROM nest_mind_pilot.assistant_workers w JOIN nest_mind_pilot.controls c ON c.owner_id=w.owner_id WHERE w.worker_hash=p_worker AND w.revoked_at IS NULL AND NOT c.paused FOR UPDATE OF w,c;
 IF NOT FOUND THEN RETURN; END IF;
 IF EXISTS(SELECT 1 FROM nest_mind_pilot.assistant_jobs j WHERE j.owner_id=w_owner AND j.status='running' AND j.lease_expires>now()) THEN RETURN; END IF;
 SELECT j.request_id,j.intent,j.alert_id INTO j_id,j_intent,j_alert FROM nest_mind_pilot.assistant_jobs j WHERE j.owner_id=w_owner AND j.status='queued' AND j.created_at>now()-interval '1 hour' ORDER BY j.created_at,j.request_id LIMIT 1 FOR UPDATE SKIP LOCKED;
 IF NOT FOUND THEN RETURN; END IF;
 j_lease:=gen_random_uuid();
 SELECT jsonb_build_object('capturedAt',now(),'unreviewedAlerts',COALESCE((
  SELECT jsonb_agg(jsonb_build_object('kind',a.kind,'category',a.category,'priority',a.priority,'count',a.n) ORDER BY a.kind,a.category,a.priority) FROM
   (SELECT CASE WHEN category='operations' AND title ~* 'customer inquiry|customer inquiries|purchase inquiry|purchase inquiries|quote request|quote requests' THEN 'customer-inquiry' ELSE 'business-review' END kind,category,priority,count(*) n FROM nest_mind_pilot.owner_alerts WHERE owner_id=w_owner AND reviewed_at IS NULL GROUP BY 1,category,priority) a
 ),'[]'::jsonb),
 'selectedAlert',(SELECT jsonb_build_object('kind',CASE WHEN a.category='operations' AND a.title ~* 'customer inquiry|customer inquiries|purchase inquiry|purchase inquiries|quote request|quote requests' THEN 'customer-inquiry' ELSE 'business-review' END,'category',a.category,'priority',a.priority,'reviewed',a.reviewed_at IS NOT NULL) FROM nest_mind_pilot.owner_alerts a WHERE a.owner_id=w_owner AND a.alert_id=j_alert),
 'supplierPrograms',CASE WHEN j_intent IN ('review-suppliers','draft-next-steps') THEN COALESCE((
 SELECT jsonb_agg(jsonb_build_object('supplier',s.supplier_id,'account',s.account_status,'direct',s.direct_status,'offerAccess',s.offer_access,'observedAt',s.observed_at) ORDER BY s.supplier_id)
 FROM (SELECT DISTINCT ON(supplier_id) supplier_id,account_status,direct_status,offer_access,observed_at FROM nest_mind_pilot.supplier_direct_program_evidence WHERE owner_id=w_owner AND supplier_id IN ('rsc','bcw','cinereplicas','alliance-entertainment','diecast-dropshipper') ORDER BY supplier_id,observed_at DESC,recorded_at DESC) s
 ),'[]'::jsonb) ELSE '[]'::jsonb END) INTO snapshot;
 UPDATE nest_mind_pilot.assistant_jobs j SET status='running',lease=j_lease,worker_hash=p_worker,lease_expires=now()+interval '5 minutes',evidence=snapshot WHERE j.owner_id=w_owner AND j.request_id=j_id;
 RETURN QUERY SELECT j_id,j_lease,j_intent,snapshot;
END $$;

CREATE OR REPLACE FUNCTION nest_mind_pilot.assistant_finish(p_worker text,p_id uuid,p_lease uuid,p_answer text,p_ok boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n integer;
BEGIN
 IF p_ok AND (p_answer IS NULL OR length(trim(p_answer)) NOT BETWEEN 1 AND 6000) THEN RETURN false; END IF;
 UPDATE nest_mind_pilot.assistant_jobs j SET status=CASE WHEN p_ok THEN 'completed' ELSE 'blocked' END,answer=CASE WHEN p_ok THEN p_answer ELSE 'The local assistant did not produce a usable result. Review the evidence or retry after checking the hardware.' END,completed_at=now()
 WHERE j.request_id=p_id AND j.lease=p_lease AND j.worker_hash=p_worker AND j.status='running' AND j.lease_expires>now()
 AND EXISTS(SELECT 1 FROM nest_mind_pilot.assistant_workers w JOIN nest_mind_pilot.controls c ON c.owner_id=w.owner_id WHERE w.worker_hash=p_worker AND w.owner_id=j.owner_id AND w.revoked_at IS NULL AND NOT c.paused);
 GET DIAGNOSTICS n=ROW_COUNT; RETURN n=1;
END $$;
REVOKE ALL ON FUNCTION nest_mind_pilot.assistant_enqueue(text,uuid,text,uuid,boolean,text),nest_mind_pilot.assistant_list(text),nest_mind_pilot.assistant_suggestions(text),nest_mind_pilot.assistant_claim(text),nest_mind_pilot.assistant_finish(text,uuid,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION nest_mind_pilot.assistant_enqueue(text,uuid,text,uuid,boolean,text),nest_mind_pilot.assistant_list(text),nest_mind_pilot.assistant_suggestions(text) TO nest_mind_app;
GRANT EXECUTE ON FUNCTION nest_mind_pilot.assistant_claim(text),nest_mind_pilot.assistant_finish(text,uuid,uuid,text,boolean) TO meridian_assistant_worker;
