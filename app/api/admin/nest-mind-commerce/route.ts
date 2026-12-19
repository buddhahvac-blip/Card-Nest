import {studioOwner} from '@/lib/studio-auth';
import {strictBody,rateLimit,failure,json} from '@/lib/http';
import {reviewCommerceQuote,MAX_MONEY_CENTS} from '@/lib/nest-mind-commerce';
import {z} from 'zod';
import {marginSummary} from '@/lib/nest-mind-activity';
import {saveActivity} from '@/lib/nest-mind-activity-store';

export const dynamic='force-dynamic';
const money=z.number().int().min(0).max(MAX_MONEY_CENTS);
const quote=z.strictObject({requestId:z.string().uuid(),revenueCents:money.min(1),productCostCents:money,inboundFreightCents:money,outboundFulfillmentCents:money,feesCents:money,acquisitionCostCents:money,otherVariableCostCents:money,costsConfirmed:z.boolean()});

export async function POST(req:Request){
 try{
  const owner=await studioOwner();
  if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const input=await strictBody(req,quote,2048);
  await rateLimit('nest-mind-commerce-review:'+owner.userId,20);
  const review=reviewCommerceQuote(input);
  const auditStatus=await saveActivity(owner.userId,input.requestId,marginSummary(review));
  return json({...review,auditStatus});
 }catch(error){return failure(error)}
}
