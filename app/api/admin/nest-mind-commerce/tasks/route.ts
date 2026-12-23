import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {studioOwner} from '@/lib/studio-auth';
import {json,failure,strictBody} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {saveReviewTask,loadReviewTasks,setReviewPaused,isReviewPaused} from '@/lib/nest-mind-task-store';
import {WORK_TYPES,type WorkKind} from '@/lib/nest-mind-operations';
import {z} from 'zod';
import {runEvidenceReview} from '@/lib/nest-mind-evidence-review';
import {evidenceTasks} from '@/lib/nest-mind-evidence-tasks';
export const dynamic='force-dynamic';
const inputSchema=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('add'),kind:z.string().refine(k=>Object.hasOwn(WORK_TYPES,k)),subjectId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),sourceVerified:z.boolean()}),
 z.strictObject({action:z.literal('pause'),paused:z.boolean()}),
 z.strictObject({action:z.literal('generate')})
]);
export async function GET(){
 try{
 const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
 const query=activityQuery();if(!query)return json({error:'Pilot storage disabled.'},503);
 return json({tasks:await loadReviewTasks(query,owner.userId),paused:await isReviewPaused(query,owner.userId)});
 }catch(error){return failure(error)}
}
export async function POST(req:Request){
 try{
 const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
 const input=await strictBody(req,inputSchema,2048);
 const query=activityQuery();if(!query)return json({error:'Pilot storage disabled.'},503);
 if(input.action==='pause'){await setReviewPaused(query,owner.userId,input.paused);return json({paused:input.paused});}
 if(!await allowPilotReview(query,owner.userId,'task'))return json({error:'Please wait a minute before trying again.'},429);
 const now=new Date().toISOString();
 if(input.action==='generate'){
  if(await isReviewPaused(query,owner.userId))return json({error:'Resume the review queue first.'},409);
  const report=await runEvidenceReview(query,now);
  const signals=evidenceTasks({reviewedAt:report.reviewedAt,catalogCount:report.catalogCount,freshMarketSkuCount:report.freshMarketSkuCount,supplierCount:report.supplierCount,unconfirmedUnits:report.unconfirmedUnits,missingFeeds:report.feeds.filter(f=>!f.fresh).length});
  let saved=0;
  for(const signal of signals){
   if(await isReviewPaused(query,owner.userId))break;
   if((await saveReviewTask(query,owner.userId,signal,now)).saved)saved++;
  }
  return json({status:'review-tasks-only',identified:signals.length,saved,canExecute:false,canSpend:false,canSend:false});
 }
 return json(await saveReviewTask(query,owner.userId,{kind:input.kind as WorkKind,subjectId:input.subjectId,sourceVerified:input.sourceVerified,observedAt:now},now));
 }catch(error){return failure(error)}
}
