import {studioOwner} from '@/lib/studio-auth';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {failure,json} from '@/lib/http';
import {readMeridianSupplierReadiness} from '@/lib/meridian-supplier-readiness';
export const dynamic='force-dynamic';
export async function GET(){try{const owner=await studioOwner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);const query=activityQuery();if(!query)return json({error:'Isolated pilot storage unavailable.'},503);return json(await readMeridianSupplierReadiness(query,owner.userId,new Date().toISOString()))}catch(e){return failure(e)}}
