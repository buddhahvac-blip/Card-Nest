import {z} from 'zod';
import {studioOwner} from '@/lib/studio-auth';
import {json,failure,strictBody,RequestError} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {isReviewPaused} from '@/lib/nest-mind-task-store';
import {researchPublic,RESEARCH_SOURCES,researchEndpoint} from '@/lib/nest-mind-public-research';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const schema=z.strictObject({source:z.enum(RESEARCH_SOURCES),query:z.string().trim().min(3).max(120)});
export async function POST(req:Request){
 try{
  const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const input=await strictBody(req,schema,1024);
  try{researchEndpoint(input)}catch(e){throw new RequestError(e instanceof Error?e.message:'Invalid public topic',400)}
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  if(await isReviewPaused(query,owner.userId))return json({error:'Agent execution is paused.'},409);
  if(!await allowPilotReview(query,owner.userId,'run'))return json({error:'Please wait a minute before trying again.'},429);
  if(await isReviewPaused(query,owner.userId))return json({error:'Agent execution is paused.'},409);
  return json(await researchPublic(input));
 }catch(e){return failure(e)}
}
