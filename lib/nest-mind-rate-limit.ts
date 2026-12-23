import type {ActivityQuery} from './nest-mind-activity';
const LIMITS={margin:20,supplier:10,task:20,enqueue:20,run:10} as const;
export type ReviewAction=keyof typeof LIMITS;
/** Isolated pilot rate limiter. Never uses the primary/store database. */
export async function allowPilotReview(query:ActivityQuery,ownerId:string,action:ReviewAction){
 if(!ownerId||!Object.hasOwn(LIMITS,action))throw new RangeError('Invalid review scope');
 const result=await query(`INSERT INTO nest_mind_pilot.review_rate_limits(owner_id,action,request_count,expires_at)
 VALUES($1,$2,1,now()+interval '1 minute')
 ON CONFLICT(owner_id,action) DO UPDATE SET request_count=CASE WHEN nest_mind_pilot.review_rate_limits.expires_at<=now() THEN 1 ELSE nest_mind_pilot.review_rate_limits.request_count+1 END,
 expires_at=CASE WHEN nest_mind_pilot.review_rate_limits.expires_at<=now() THEN now()+interval '1 minute' ELSE nest_mind_pilot.review_rate_limits.expires_at END
 WHERE nest_mind_pilot.review_rate_limits.expires_at<=now() OR nest_mind_pilot.review_rate_limits.request_count<$3
 RETURNING request_count`,[ownerId,action,LIMITS[action]]);
 return result.rows.length===1;
}
