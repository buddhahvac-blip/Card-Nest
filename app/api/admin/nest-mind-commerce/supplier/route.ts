import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {z} from 'zod';
import {studioOwner} from '@/lib/studio-auth';
import {strictBody,json,failure,RequestError} from '@/lib/http';
import {MAX_MONEY_CENTS} from '@/lib/nest-mind-commerce';
import {compareSupplierOffers} from '@/lib/nest-mind-supplier';
import {supplierSummary} from '@/lib/nest-mind-activity';
import {saveActivity,activityQuery} from '@/lib/nest-mind-activity-store';
export const dynamic='force-dynamic';
const money=z.number().int().min(0).max(MAX_MONEY_CENTS);
const quote=z.strictObject({revenueCents:money.min(1),productCostCents:money,inboundFreightCents:money,outboundFulfillmentCents:money,feesCents:money,acquisitionCostCents:money,otherVariableCostCents:money,costsConfirmed:z.boolean()});
const offer=z.strictObject({supplier:z.string().trim().min(1).max(100),sourceReference:z.string().trim().min(1).max(200),quoteDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),verified:z.boolean(),quote});
const input=z.strictObject({requestId:z.string().uuid(),product:z.string().trim().min(1).max(200),quantity:z.number().int().min(1).max(10000),offers:z.array(offer).min(2).max(10)});
export async function POST(req:Request){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const data=await strictBody(req,input,16384);
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  if(!await allowPilotReview(query,owner.userId,'supplier'))return json({error:'Please wait a minute before trying again.'},429);
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Pacific/Honolulu',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  try{const result=compareSupplierOffers(data.product,data.quantity,data.offers,today);const auditStatus=await saveActivity(owner.userId,data.requestId,supplierSummary(result));return json({...result,auditStatus})}
  catch(error){if(error instanceof RangeError)throw new RequestError(error.message);throw error}
 }catch(error){return failure(error)}
}
