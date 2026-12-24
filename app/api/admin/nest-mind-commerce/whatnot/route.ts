import {z} from 'zod';
import {studioOwner} from '@/lib/studio-auth';
import {json,failure,strictBody} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {isReviewPaused} from '@/lib/nest-mind-task-store';
import {observeWhatnot} from '@/lib/nest-mind-whatnot-read';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function POST(req:Request){
 try{
  const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  await strictBody(req,z.strictObject({}),64);
  // A single seller token must never be shared across unrelated admin accounts.
  const token=process.env.NEST_MIND_WHATNOT_READ_TOKEN;
  const boundOwner=process.env.NEST_MIND_WHATNOT_OWNER_ID;
  if(process.env.NEST_MIND_WHATNOT_READ_ENABLED!=='true'||!token||!boundOwner||owner.userId!==boundOwner)return json({error:'Whatnot read-only access is not configured for this owner.'},503);
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  if(await isReviewPaused(query,owner.userId))return json({error:'Agent execution is paused.'},409);
  if(!await allowPilotReview(query,owner.userId,'run'))return json({error:'Please wait before trying again.'},429);
  if(await isReviewPaused(query,owner.userId))return json({error:'Agent execution is paused.'},409);
  const snapshot=await observeWhatnot(token);
  return json(snapshot);
 }catch(e){return failure(e)}
}
