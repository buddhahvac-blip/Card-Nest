-- Apply ONLY to Nest Mind Commerce Pilot - Isolated, never the storefront.
-- Analysis queue and manual review only; no DELETE, TRUNCATE or business write permissions.
GRANT INSERT (owner_id, kind, subject_id, observed_at, source_verified, status),
      UPDATE (observed_at, source_verified, status)
ON nest_mind_pilot.tasks TO nest_mind_app;
GRANT INSERT (owner_id, paused), UPDATE (paused, updated_at)
ON nest_mind_pilot.controls TO nest_mind_app;
GRANT INSERT (owner_id, request_id, workflow, payload),
      UPDATE (status, completed_at, payload)
ON nest_mind_pilot.execution_jobs TO nest_mind_app;
-- The controls default remains paused; no owner or jobs are inserted by this migration.
