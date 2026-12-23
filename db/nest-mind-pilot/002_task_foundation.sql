-- Dedicated isolated pilot only. No production migration or execution privileges.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.tasks (owner_id text NOT NULL, task_id uuid NOT NULL DEFAULT gen_random_uuid(), kind text NOT NULL CHECK(kind IN ('payment-mismatch','shipment-exception','inventory-conflict','supplier-quote','customer-message','supplier-message','margin-review','market-research','acquisition-review','retention-review')), subject_id text NOT NULL CHECK(subject_id ~ '^[A-Za-z0-9_-]{1,100}$'), observed_at timestamptz NOT NULL, source_verified boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','needs-evidence','owner-review','closed')), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner_id,task_id), UNIQUE(owner_id,kind,subject_id));

CREATE TABLE IF NOT EXISTS nest_mind_pilot.controls (owner_id text PRIMARY KEY, paused boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now());

REVOKE ALL ON nest_mind_pilot.tasks, nest_mind_pilot.controls FROM PUBLIC;

CREATE INDEX IF NOT EXISTS nest_mind_tasks_owner_status ON nest_mind_pilot.tasks(owner_id,status,created_at);
