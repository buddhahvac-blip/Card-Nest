import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {randomUUID,timingSafeEqual} from 'node:crypto';
import {studioOwner} from '@/lib/studio-auth';
import {strictBody,json,failure,RequestError} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {analysisInputSchema,enqueueAnalysisJob,runAnalysisBatch} from '@/lib/nest-mind-analysis-worker';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(req:Request){
 try{
  const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();if(!query)return json({error:'Isolated preview storage disabled.'},503);
  const data=await strictBody(req,analysisInputSchema,16384);
  if(!await allowPilotReview(query,owner.userId,data.action==='run'?'run':'enqueue'))return json({error:'Please wait a minute before trying again.'},429);
  if(data.action==='run')return json(await runAnalysisBatch(query,owner.userId));
  try{
   const result=await enqueueAnalysisJob(query,owner.userId,data.requestId??randomUUID(),data.job);
   if(!result)return json({error:'Execution paused, queue full or request rejected.'},409);
   return json(result,result.duplicate?200:202);
  }catch(error){if(error instanceof RangeError)throw new RequestError(error.message);throw error}
 }catch(error){return failure(error)}
}
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET;
 const actual=Buffer.from(req.headers.get('authorization')??'');
 const expected=Buffer.from('Bearer '+(secret??''));
 if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return json({status:'unauthorized'},401);
 const query=activityQuery();if(!query)return json({status:'disabled'},503);
 try{return json(await runAnalysisBatch(query,null))}
 catch{return json({status:'unavailable'},503)}
}
