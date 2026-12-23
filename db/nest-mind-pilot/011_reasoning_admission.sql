-- Isolated Nest Mind pilot only. No production schema, permissions or credentials.
CREATE TABLE IF NOT EXISTS nest_mind_pilot.reasoning_budget (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 started_at timestamptz NOT NULL,
 review_day date NOT NULL,
 day_count integer NOT NULL CHECK(day_count BETWEEN 1 AND 10),
 total_count integer NOT NULL CHECK(total_count BETWEEN 1 AND 300)
);
CREATE TABLE IF NOT EXISTS nest_mind_pilot.reasoning_attempts (
 attempt_id uuid PRIMARY KEY,
 owner_id text NOT NULL,
 started_at timestamptz NOT NULL DEFAULT now(),
 finished_at timestamptz,
 outcome text NOT NULL DEFAULT 'reserved' CHECK(outcome IN ('reserved','ai-prioritized','deterministic-only','failed'))
);
REVOKE ALL ON nest_mind_pilot.reasoning_budget,nest_mind_pilot.reasoning_attempts FROM PUBLIC;
GRANT SELECT,INSERT ON nest_mind_pilot.reasoning_budget,nest_mind_pilot.reasoning_attempts TO nest_mind_app;
GRANT UPDATE(review_day,day_count,total_count) ON nest_mind_pilot.reasoning_budget TO nest_mind_app;
GRANT UPDATE(outcome,finished_at) ON nest_mind_pilot.reasoning_attempts TO nest_mind_app;
