CREATE TABLE IF NOT EXISTS cardnest_v1.rune_team_campaign_battles (
 id uuid PRIMARY KEY,
 user_id text NOT NULL REFERENCES cardnest_v1.users(id) ON DELETE CASCADE,
 floor integer NOT NULL CHECK (floor BETWEEN 1 AND 30),
 revision integer NOT NULL DEFAULT 0 CHECK (revision BETWEEN 0 AND 101),
 state jsonb NOT NULL CHECK (jsonb_typeof(state)='object'),
 status text NOT NULL CHECK (status IN ('playing','won','lost','abandoned')),
 started_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '24 hours')
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS rune_team_campaign_battles_owner_idx
 ON cardnest_v1.rune_team_campaign_battles(user_id,updated_at DESC);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS cardnest_v1.rune_team_campaign_clears (
 user_id text NOT NULL REFERENCES cardnest_v1.users(id) ON DELETE CASCADE,
 floor integer NOT NULL CHECK (floor BETWEEN 1 AND 30),
 battle_id uuid NOT NULL UNIQUE REFERENCES cardnest_v1.rune_team_campaign_battles(id),
 cleared_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,floor)
);
