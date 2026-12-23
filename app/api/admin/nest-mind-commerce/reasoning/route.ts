import {z} from 'zod';
import {studioOwner} from '@/lib/studio-auth';
import {json,failure,strictBody} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {runEvidenceReview} from '@/lib/nest-mind-evidence-review';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {isReviewPaused} from '@/lib/nest-mind-task-store';
import {prioritizeEvidence} from '@/lib/nest-mind-reasoning';
export const runtime='nodejs';
export const dynamic='force-dynamic';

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
  const result=await prioritizeEvidence({
   catalogCount:report.catalogCount,
   freshMarketSkuCount:report.freshMarketSkuCount,
   supplierCount:report.supplierCount,
   unconfirmedUnits:report.unconfirmedUnits,
   missingFeeds:report.feeds.filter(feed=>!feed.fresh).length,
  },process.env);
  return json({...result,reviewedAt:report.reviewedAt});
 }catch(error){return failure(error)}
}
