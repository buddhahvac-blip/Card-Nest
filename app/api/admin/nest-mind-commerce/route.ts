import {allowPilotReview} from '@/lib/nest-mind-rate-limit';
import {studioOwner} from '@/lib/studio-auth';
import {strictBody,failure,json} from '@/lib/http';
import {reviewCommerceQuote,MAX_MONEY_CENTS} from '@/lib/nest-mind-commerce';
import {z} from 'zod';
import {marginSummary} from '@/lib/nest-mind-activity';
import {saveActivity,activityQuery} from '@/lib/nest-mind-activity-store';

export const dynamic='force-dynamic';
const money=z.number().int().min(0).max(MAX_MONEY_CENTS);
const quote=z.strictObject({requestId:z.string().uuid(),revenueCents:money.min(1),productCostCents:money,inboundFreightCents:money,outboundFulfillmentCents:money,feesCents:money,acquisitionCostCents:money,otherVariableCostCents:money,costsConfirmed:z.boolean()});

export async function POST(req:Request){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const input=await strictBody(req,quote,2048);
  const query=activityQuery();if(!query)return json({error:'Isolated pilot storage disabled.'},503);
  if(!await allowPilotReview(query,owner.userId,'margin'))return json({error:'Please wait a minute before trying again.'},429);
  const review=reviewCommerceQuote(input);
  const auditStatus=await saveActivity(owner.userId,input.requestId,marginSummary(review));
  return json({...review,auditStatus});
 }catch(error){return failure(error)}
}
