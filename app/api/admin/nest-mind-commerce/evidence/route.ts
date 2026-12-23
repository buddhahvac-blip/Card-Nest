import {studioOwner} from '@/lib/studio-auth';
import {json,failure} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {runEvidenceReview} from '@/lib/nest-mind-evidence-review';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();
  if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  return json(await runEvidenceReview(query,new Date().toISOString()));
 }catch(error){return failure(error)}
}
