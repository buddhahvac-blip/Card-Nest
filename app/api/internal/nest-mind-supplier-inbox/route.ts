import {activityQuery} from '@/lib/nest-mind-activity-store';
import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {failure,json,limitedText,RequestError} from '@/lib/http';
import {ingestSupplierInboxReceipt,supplierInboxOwner,supplierInboxReceiptSchema} from '@/lib/nest-mind-supplier-inbox';
export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(req:Request){
 try{
  const owner=supplierInboxOwner(process.env,req.headers.get('authorization'));
  if(!owner)return json({error:'Supplier inbox ingestion is disabled or unauthorized.'},403);
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new RequestError('JSON required',415);
  let raw:unknown;
  try{raw=JSON.parse(await limitedText(req,16384))}catch(e){if(e instanceof RequestError)throw e;throw new RequestError('Invalid JSON')}
  if(!supplierInboxReceiptSchema.safeParse(raw).success)throw new RequestError('Invalid or unexpected receipt fields');
  if(!await allowPilotReview(query,owner,'task'))return json({error:'Please wait before attempting another receipt.'},429);
  try{
   const result=await ingestSupplierInboxReceipt(query,owner,raw,new Date().toISOString());
   return json(result,result.status==='paused'?409:result.status==='duplicate'?200:201);
  }catch(e){if(e instanceof RangeError)throw new RequestError(e.message);throw e}
 }catch(e){return failure(e)}
}
