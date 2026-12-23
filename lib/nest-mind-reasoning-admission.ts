import type {ActivityQuery} from './nest-mind-activity';
// Conservative, deployment-wide pilot quotas. Every attempted model call consumes a
// reservation, including provider failure. No automatic retries or refund of quota.
export const DAILY_AI_ATTEMPTS=10;
export const TOTAL_AI_ATTEMPTS=300;
export const RESERVE_REASONING_SQL=`WITH enabled AS (
 SELECT owner_id FROM nest_mind_pilot.controls WHERE owner_id=$1 AND paused=false FOR SHARE
), quota AS (
 INSERT INTO nest_mind_pilot.reasoning_budget(singleton,started_at,review_day,day_count,total_count)
 SELECT true,now(),(now() AT TIME ZONE 'Pacific/Honolulu')::date,1,1 FROM enabled
 ON CONFLICT(singleton) DO UPDATE SET
 review_day=EXCLUDED.review_day,
 day_count=CASE WHEN nest_mind_pilot.reasoning_budget.review_day<EXCLUDED.review_day THEN 1 ELSE nest_mind_pilot.reasoning_budget.day_count+1 END,
 total_count=nest_mind_pilot.reasoning_budget.total_count+1
 WHERE nest_mind_pilot.reasoning_budget.started_at>now()-interval '30 days'
 AND nest_mind_pilot.reasoning_budget.total_count<300
 AND (nest_mind_pilot.reasoning_budget.review_day<EXCLUDED.review_day OR
 (nest_mind_pilot.reasoning_budget.review_day=EXCLUDED.review_day AND nest_mind_pilot.reasoning_budget.day_count<10))
 RETURNING singleton
), receipt AS (
 INSERT INTO nest_mind_pilot.reasoning_attempts(attempt_id,owner_id)
 SELECT $2::uuid,$1 FROM quota RETURNING attempt_id
) SELECT attempt_id FROM receipt`;
export async function reserveReasoningAttempt(query:ActivityQuery,ownerId:string,attemptId:string){
 if(!ownerId||!attemptId)throw new RangeError('Missing reasoning admission scope');
 return (await query(RESERVE_REASONING_SQL,[ownerId,attemptId])).rows.length===1;
}
export async function finishReasoningAttempt(query:ActivityQuery,ownerId:string,attemptId:string,outcome:'ai-prioritized'|'deterministic-only'|'failed'){
 if(!ownerId||!attemptId||!['ai-prioritized','deterministic-only','failed'].includes(outcome))throw new RangeError('Invalid reasoning outcome');
 const r=await query("UPDATE nest_mind_pilot.reasoning_attempts SET outcome=$3,finished_at=now() WHERE attempt_id=$2::uuid AND owner_id=$1 AND outcome='reserved' RETURNING attempt_id",[ownerId,attemptId,outcome]);
 if(r.rows.length!==1)throw new Error('Reasoning audit not confirmed');
}
