-- REVIEW DRAFT ONLY: apply only to isolated NestMind private preview after owner approval.
-- Dedicated physical queue; no changes to assistant_jobs, claims, worker permissions,
-- owner alerts, supplier evidence, customer records or storefront.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.assistant_problem_proposals(
 owner_id text NOT NULL, request_id uuid NOT NULL, scope jsonb NOT NULL CHECK(jsonb_typeof(scope)='object'),
 evidence_digest text NOT NULL CHECK(evidence_digest ~ '^[a-f0-9]{64}$'), report_digest text NOT NULL CHECK(report_digest ~ '^[a-f0-9]{64}$'),
 proposal_digest text NOT NULL CHECK(proposal_digest ~ '^[a-f0-9]{64}$'),policy_version text NOT NULL,
 expires_at timestamptz NOT NULL,preview jsonb NOT NULL CHECK(jsonb_typeof(preview)='object'),
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(owner_id,request_id),UNIQUE(owner_id,request_id,proposal_digest)
);
CREATE TABLE IF NOT EXISTS nest_mind_pilot.assistant_problem_approvals(
 owner_id text NOT NULL,request_id uuid NOT NULL,proposal_digest text NOT NULL CHECK(proposal_digest ~ '^[a-f0-9]{64}$'),
 approved_at timestamptz NOT NULL,PRIMARY KEY(owner_id,request_id),UNIQUE(owner_id,request_id,proposal_digest),
 FOREIGN KEY(owner_id,request_id,proposal_digest) REFERENCES nest_mind_pilot.assistant_problem_proposals(owner_id,request_id,proposal_digest)
);
-- Approval is queue admission; no mutable status row. Artifact insertion is
-- atomic, immutable completion and one-use receipt. Either blocked or completed.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.assistant_problem_artifacts(
 owner_id text NOT NULL,request_id uuid NOT NULL,proposal_digest text NOT NULL CHECK(proposal_digest ~ '^[a-f0-9]{64}$'),
 artifact_digest text NOT NULL CHECK(artifact_digest ~ '^[a-f0-9]{64}$'),artifact jsonb NOT NULL CHECK(jsonb_typeof(artifact)='object'),
 final_status text NOT NULL CHECK(final_status IN ('completed','blocked')),completed_at timestamptz NOT NULL,
 PRIMARY KEY(owner_id,request_id),FOREIGN KEY(owner_id,request_id,proposal_digest) REFERENCES nest_mind_pilot.assistant_problem_approvals(owner_id,request_id,proposal_digest),
 CHECK((final_status='completed' AND artifact->>'kind'='private-problem-report') OR (final_status='blocked' AND artifact->>'kind'='blocked-private-task')),
 CHECK(artifact->'externalActionsExecuted'='false'::jsonb AND artifact->'unresolvedBusinessAction'='true'::jsonb)
);
REVOKE ALL ON nest_mind_pilot.assistant_problem_proposals,nest_mind_pilot.assistant_problem_approvals,nest_mind_pilot.assistant_problem_artifacts FROM PUBLIC,nest_mind_app,meridian_assistant_worker;
-- Existing trusted owner-only application role; no general model/worker access,
-- no update/delete/truncate grants on any of these tables, no existing role expansion.
GRANT SELECT ON nest_mind_pilot.assistant_problem_proposals,nest_mind_pilot.assistant_problem_approvals,nest_mind_pilot.assistant_problem_artifacts TO nest_mind_app;
GRANT INSERT(owner_id,request_id,scope,evidence_digest,report_digest,proposal_digest,policy_version,expires_at,preview)
ON nest_mind_pilot.assistant_problem_proposals TO nest_mind_app;
GRANT INSERT(owner_id,request_id,proposal_digest,approved_at) ON nest_mind_pilot.assistant_problem_approvals TO nest_mind_app;
GRANT INSERT(owner_id,request_id,proposal_digest,artifact_digest,artifact,final_status,completed_at)
ON nest_mind_pilot.assistant_problem_artifacts TO nest_mind_app;

-- Acquire the existing owner control-row lock without granting direct table
-- update/read privileges. The lock is held until the caller transaction ends.
CREATE OR REPLACE FUNCTION nest_mind_pilot.problem_lock_owner(p_owner text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_owner IS NULL OR length(p_owner) NOT BETWEEN 1 AND 200 THEN RETURN false; END IF;
 PERFORM 1 FROM nest_mind_pilot.controls c WHERE c.owner_id=p_owner AND NOT c.paused FOR UPDATE;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION nest_mind_pilot.problem_lock_owner(text) FROM PUBLIC,meridian_assistant_worker;
GRANT EXECUTE ON FUNCTION nest_mind_pilot.problem_lock_owner(text) TO nest_mind_app;
