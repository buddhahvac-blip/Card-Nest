import {z} from 'zod';
import {studioOwner} from '@/lib/studio-auth';
import {json,failure,strictBody} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {runEvidenceReview} from '@/lib/nest-mind-evidence-review';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {isReviewPaused} from '@/lib/nest-mind-task-store';
import {randomUUID} from 'node:crypto';
import {prioritizeEvidence,reasoningConfigured,reasoningReadiness} from '@/lib/nest-mind-reasoning';
import {reserveReasoningAttempt,finishReasoningAttempt} from '@/lib/nest-mind-reasoning-admission';
export const runtime='nodejs';
export const dynamic='force-dynamic';

// Readiness is owner-only. Never reserve an attempt or call the model on GET.
export async function GET(){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();
  const queueState=query?(await isReviewPaused(query,owner.userId)?'paused':'review-enabled'):'unavailable';
  return json({...reasoningReadiness(process.env),queueState});
 }catch(error){return failure(error)}
}

export async function POST(req:Request){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  await strictBody(req,z.strictObject({}),256);
  const query=activityQuery();
  if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  if(await isReviewPaused(query,owner.userId))return json({error:'Agent execution is paused.'},409);
  // Share the existing execution quota; do not add a separate unbounded request path.
  if(!await allowPilotReview(query,owner.userId,'run'))return json({error:'Please wait a minute before trying again.'},429);
  const report=await runEvidenceReview(query,new Date().toISOString());
  if(await isReviewPaused(query,owner.userId))return json({error:'Agent execution is paused.'},409);
  const enabled=reasoningConfigured(process.env);
  const attemptId=enabled?randomUUID():null;
  if(attemptId&&!await reserveReasoningAttempt(query,owner.userId,attemptId))return json({error:'Reasoning trial limit reached or queue paused. No AI call was made.'},429);
  const result=await prioritizeEvidence({
   catalogCount:report.catalogCount,
   freshMarketSkuCount:report.freshMarketSkuCount,
   supplierCount:report.supplierCount,
   unconfirmedUnits:report.unconfirmedUnits,
   missingFeeds:report.feeds.filter(feed=>!feed.fresh).length,
  },process.env);
  if(attemptId)await finishReasoningAttempt(query,owner.userId,attemptId,result.status);
  return json({...result,reviewedAt:report.reviewedAt,modelAttemptReserved:!!attemptId});
 }catch(error){return failure(error)}
}
