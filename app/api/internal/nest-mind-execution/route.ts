import {randomUUID,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {studioOwner} from '@/lib/studio-auth';
import {strictBody,json,failure} from '@/lib/http';
import {activityQuery} from '@/lib/nest-mind-activity-store';
import {marginSummary,supplierSummary,type ActivityQuery} from '@/lib/nest-mind-activity';
import {reviewCommerceQuote,MAX_MONEY_CENTS} from '@/lib/nest-mind-commerce';
import {compareSupplierOffers} from '@/lib/nest-mind-supplier';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const money=z.number().int().min(0).max(MAX_MONEY_CENTS);
const quote=z.strictObject({revenueCents:money.min(1),productCostCents:money,inboundFreightCents:money,outboundFulfillmentCents:money,feesCents:money,acquisitionCostCents:money,otherVariableCostCents:money,costsConfirmed:z.boolean()});
const offer=z.strictObject({supplier:z.string().trim().min(1).max(100),sourceReference:z.string().trim().min(1).max(200),quoteDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),verified:z.boolean(),quote});
const job=z.discriminatedUnion('workflow',[
 z.strictObject({workflow:z.literal('profitability'),quote}),
 z.strictObject({workflow:z.literal('supplier'),product:z.string().trim().min(1).max(200),quantity:z.number().int().min(1).max(10000),offers:z.array(offer).min(2).max(10)})
]);
const input=z.discriminatedUnion('action',[z.strictObject({action:z.literal('enqueue'),job}),z.strictObject({action:z.literal('run')})]);
function evaluate(payload:unknown){
 const data=job.parse(payload);
 if(data.workflow==='profitability')return marginSummary(reviewCommerceQuote(data.quote));
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Pacific/Honolulu',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return supplierSummary(compareSupplierOffers(data.product,data.quantity,data.offers,today));
}
const gate="j.status='pending' AND c.paused=false";
// Only the explicitly unpaused owner is eligible. Selection is bounded; final commit rechecks the control and locks both rows.
async function runBatch(query:ActivityQuery,ownerId:string|null){
 const {rows}=await query(`SELECT j.owner_id,j.request_id,j.payload,j.workflow FROM nest_mind_pilot.execution_jobs j
 JOIN nest_mind_pilot.controls c ON c.owner_id=j.owner_id WHERE ${gate} AND ($1::text IS NULL OR j.owner_id=$1) ORDER BY j.created_at,j.request_id LIMIT 10`,[ownerId]);
 let completed=0,invalid=0;
 for(const row of rows){
  let summary:ReturnType<typeof evaluate>;
  try{summary=evaluate(row.payload);if(summary.workflow!==row.workflow)throw new Error('Workflow mismatch')}
  catch{
   const result=await query(`UPDATE nest_mind_pilot.execution_jobs j SET status='invalid',completed_at=now(),payload='{}'::jsonb FROM nest_mind_pilot.controls c
    WHERE c.owner_id=j.owner_id AND ${gate} AND j.owner_id=$1 AND j.request_id=$2 RETURNING j.request_id`,[row.owner_id,row.request_id]);
   invalid+=result.rows.length;continue;
  }
  const result=await query(`WITH locked AS (
   SELECT j.owner_id,j.request_id FROM nest_mind_pilot.execution_jobs j JOIN nest_mind_pilot.controls c ON c.owner_id=j.owner_id
   WHERE ${gate} AND j.owner_id=$1 AND j.request_id=$2 FOR UPDATE OF j,c SKIP LOCKED
  ), inserted AS (
   INSERT INTO nest_mind_pilot.runs(owner_id,request_id,workflow,outcome,offer_count,eligible_count,margin_bps)
   SELECT owner_id,request_id,$3,$4,$5,$6,$7 FROM locked ON CONFLICT(owner_id,request_id) DO NOTHING RETURNING owner_id,request_id
  ), logged AS (
   INSERT INTO nest_mind_pilot.events(owner_id,request_id,event_type) SELECT owner_id,request_id,'completed' FROM inserted RETURNING owner_id,request_id
  ) UPDATE nest_mind_pilot.execution_jobs j SET status='completed',completed_at=now(),payload='{}'::jsonb FROM logged l
   WHERE j.owner_id=l.owner_id AND j.request_id=l.request_id RETURNING j.request_id`,
  [row.owner_id,row.request_id,summary.workflow,summary.outcome,summary.offerCount,summary.eligibleCount,summary.marginBps]);
  completed+=result.rows.length;
 }
 return {status:'analysis-only',selected:rows.length,completed,invalid,canSpend:false,canSend:false,canExecuteBusinessActions:false};
}
export async function POST(req:Request){
 try{
  const owner=await studioOwner();if(!owner||!owner.verified)return json({error:'Verified owner access required.'},403);
  const query=activityQuery();if(!query)return json({error:'Isolated preview storage disabled.'},503);
  const data=await strictBody(req,input,16384);
  if(data.action==='run')return json(await runBatch(query,owner.userId));
  // Validate semantic input before storing it. Incomplete evidence is allowed but cannot qualify for a recommendation.
  evaluate(data.job);
  const id=randomUUID();
  const queued=await query(`WITH enabled AS (SELECT owner_id FROM nest_mind_pilot.controls WHERE owner_id=$1 AND paused=false FOR UPDATE)
   INSERT INTO nest_mind_pilot.execution_jobs(owner_id,request_id,workflow,payload)
   SELECT owner_id,$2,$3,$4::jsonb FROM enabled WHERE (SELECT count(*) FROM nest_mind_pilot.execution_jobs WHERE owner_id=$1 AND status='pending')<100 RETURNING request_id`,[owner.userId,id,data.job.workflow,JSON.stringify(data.job)]);
  if(!queued.rows.length)return json({error:'Execution paused or queue full.'},409);
  return json({requestId:id,status:'pending',canSpend:false,canSend:false},202);
 }catch(error){return failure(error)}
}
export async function GET(req:Request){
 const secret=process.env.CRON_SECRET;
 const actual=Buffer.from(req.headers.get('authorization')??'');
 const expected=Buffer.from('Bearer '+(secret??''));
 if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return json({status:'unauthorized'},401);
 // activityQuery enforces a distinct pinned Neon host and VERCEL_ENV=preview.
 const query=activityQuery();if(!query)return json({status:'disabled'},503);
 try{return json(await runBatch(query,null))}
 catch{return json({status:'unavailable'},503)}
}
