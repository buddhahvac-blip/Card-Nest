import {studioOwner} from '@/lib/studio-auth';
import {json,failure} from '@/lib/http';
import {activityHistory} from '@/lib/nest-mind-activity-store';
export const dynamic='force-dynamic';
export async function GET(){
 try{const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);return json(await activityHistory(owner.userId))}catch(error){return failure(error)}
}
