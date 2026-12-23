-- Isolated Nest Mind pilot only. Do not apply to storefront database.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.execution_jobs (
 owner_id text NOT NULL,
 request_id uuid NOT NULL,
 workflow text NOT NULL CHECK (workflow IN ('profitability','supplier')),
 payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','invalid')),
 created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz,
 PRIMARY KEY (owner_id,request_id)
);
CREATE INDEX IF NOT EXISTS execution_jobs_pending_idx ON nest_mind_pilot.execution_jobs(created_at) WHERE status='pending';