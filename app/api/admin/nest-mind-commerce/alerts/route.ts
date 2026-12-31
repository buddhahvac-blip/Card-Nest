import {studioOwner} from '@/lib/studio-auth';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {json,failure,strictBody} from '@/lib/http';
import {alertInput,readOwnerAlerts,changeOwnerAlerts} from '@/lib/nest-mind-owner-alerts';
export const dynamic='force-dynamic';
export async function GET(){try{const owner=await studioOwner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);const q=activityQuery();if(!q)return json({error:'Isolated pilot storage unavailable.'},503);return json(await readOwnerAlerts(q,owner.userId))}catch(e){return failure(e)}}
export async function POST(req:Request){try{const owner=await studioOwner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);const q=activityQuery();if(!q)return json({error:'Isolated pilot storage unavailable.'},503);const p=await strictBody(req,alertInput,1024);if(!await allowPilotReview(q,owner.userId,'task'))return json({error:'Please wait before trying again.'},429);const result=await changeOwnerAlerts(q,owner.userId,p);return json(result,result.recorded?200:409)}catch(e){return failure(e)}}
