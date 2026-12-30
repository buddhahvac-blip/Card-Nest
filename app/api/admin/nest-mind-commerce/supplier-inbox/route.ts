import {studioOwner} from '@/lib/studio-auth';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {failure,json} from '@/lib/http';
import {listSupplierInboxEvidence} from '@/lib/nest-mind-supplier-inbox';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage unavailable.'},503);
  return json(await listSupplierInboxEvidence(query,owner.userId));
 }catch(e){return failure(e)}
}
