import {studioOwner} from '@/lib/studio-auth';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {failure,json,strictBody,RequestError} from '@/lib/http';
import {readSupplierDirectReview,saveSupplierDirectReview,supplierDirectReviewSchema} from '@/lib/nest-mind-supplier-direct';
export const dynamic='force-dynamic';
export async function GET(){try{const owner=await studioOwner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);const query=activityQuery();if(!query)return json({error:'Isolated pilot storage unavailable.'},503);const {snapshot,...data}=await readSupplierDirectReview(query,owner.userId);return json(data)}catch(e){return failure(e)}}
export async function POST(req:Request){try{const owner=await studioOwner();if(!owner?.verified)return json({error:'Verified owner access required.'},403);const query=activityQuery();if(!query)return json({error:'Isolated pilot storage unavailable.'},503);const input=await strictBody(req,supplierDirectReviewSchema,8192);if(!await allowPilotReview(query,owner.userId,'task'))return json({error:'Please wait before another review.'},429);try{const result=await saveSupplierDirectReview(query,owner.userId,input,new Date().toISOString());return result.recorded?json(result,201):json({error:'Review was paused or already recorded.'},409)}catch(e){if(e instanceof RangeError)throw new RequestError(e.message);throw e}}catch(e){return failure(e)}}
