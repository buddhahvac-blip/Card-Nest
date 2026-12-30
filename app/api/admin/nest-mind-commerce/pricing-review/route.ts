import {studioOwner} from '@/lib/studio-auth';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {json,failure,strictBody,RequestError} from '@/lib/http';
import {readPricingReview,ownerPricingReviewSchema,saveOwnerPricingReview} from '@/lib/nest-mind-pricing-review';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage unavailable.'},503);
  return json(await readPricingReview(query,owner.userId));
 }catch(e){return failure(e)}
}
export async function POST(req:Request){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage unavailable.'},503);
  const input=await strictBody(req,ownerPricingReviewSchema,8192);
  if(!await allowPilotReview(query,owner.userId,'task'))return json({error:'Please wait before another review.'},429);
  const data=await readPricingReview(query,owner.userId);if(!data.snapshot||!data.snapshotKey)return json({error:'Current pricing evidence required.'},409);
  try{
   const result=await saveOwnerPricingReview(query,owner.userId,data.snapshotKey,data.snapshot,input,new Date().toISOString());
   if(!result.recorded)return json({error:'Review already recorded; refresh before retrying.'},409);
   return json(result,201);
  }catch(e){if(e instanceof RangeError)throw new RequestError(e.message);throw e}
 }catch(e){return failure(e)}
}
