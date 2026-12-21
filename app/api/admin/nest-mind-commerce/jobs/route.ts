import {studioOwner} from '@/lib/studio-auth';
import {json,failure} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {listAnalysisJobs} from '@/lib/nest-mind-analysis-worker';
import {isReviewPaused} from '@/lib/nest-mind-task-store';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();if(!query)return json({error:'Isolated preview storage disabled.'},503);
  return json({jobs:await listAnalysisJobs(query,owner.userId),paused:await isReviewPaused(query,owner.userId)});
 }catch(error){return failure(error)}
}
