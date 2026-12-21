import type {ActivityQuery} from './nest-mind-activity';
import {planOperations,type WorkSignal} from './nest-mind-operations';

// Preview-only callers must authenticate the owner and use the pinned pilot connection.
// This module stores review metadata; it never executes business actions.
export async function saveReviewTask(query:ActivityQuery,ownerId:string,signal:WorkSignal,now:string){
 const plan=planOperations([signal],{now,paused:false});
 const item=plan.items[0];
 if(!ownerId||!item)throw new RangeError('Invalid owner or task');
 const result=await query(`INSERT INTO nest_mind_pilot.tasks(owner_id,kind,subject_id,observed_at,source_verified,status)
 VALUES($1,$2,$3,$4,$5,$6)
 ON CONFLICT(owner_id,kind,subject_id) DO UPDATE SET observed_at=EXCLUDED.observed_at,source_verified=EXCLUDED.source_verified,status=EXCLUDED.status
 WHERE nest_mind_pilot.tasks.status<>'closed' AND (EXCLUDED.observed_at>nest_mind_pilot.tasks.observed_at OR
 (EXCLUDED.observed_at=nest_mind_pilot.tasks.observed_at AND NOT EXCLUDED.source_verified AND nest_mind_pilot.tasks.source_verified))
 RETURNING task_id`,[ownerId,item.kind,item.subjectId,item.observedAt,signal.sourceVerified,item.status==='review-ready'?'owner-review':'needs-evidence']);
 return {saved:result.rows.length===1,canExecute:false as const};
}
export async function loadReviewTasks(query:ActivityQuery,ownerId:string){
 if(!ownerId)throw new RangeError('Invalid owner');
 const result=await query(`SELECT task_id,kind,subject_id,observed_at,source_verified,status FROM nest_mind_pilot.tasks
 WHERE owner_id=$1 AND status<>'closed' ORDER BY observed_at DESC,task_id LIMIT 200`,[ownerId]);
 return result.rows;
}
export async function setReviewPaused(query:ActivityQuery,ownerId:string,paused:boolean){
 if(!ownerId||typeof paused!=='boolean')throw new RangeError('Invalid control');
 await query(`INSERT INTO nest_mind_pilot.controls(owner_id,paused) VALUES($1,$2)
 ON CONFLICT(owner_id) DO UPDATE SET paused=EXCLUDED.paused,updated_at=now()`,[ownerId,paused]);
}
export async function isReviewPaused(query:ActivityQuery,ownerId:string){
 if(!ownerId)throw new RangeError('Invalid owner');
 const result=await query('SELECT paused FROM nest_mind_pilot.controls WHERE owner_id=$1',[ownerId]);
 return result.rows[0]?.paused!==false;
}
