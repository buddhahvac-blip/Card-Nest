import {studioOwner} from '@/lib/studio-auth';
import {json,failure} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {operationalReadiness} from '@/lib/nest-mind-operational-readiness';
export const runtime='nodejs';
export const dynamic='force-dynamic';

// Owner-only, read-only. No model calls, task submission or permission changes.
export async function GET(){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();
  if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  return json(await operationalReadiness(query,owner.userId,new Date().toISOString()));
 }catch(error){return failure(error)}
}
