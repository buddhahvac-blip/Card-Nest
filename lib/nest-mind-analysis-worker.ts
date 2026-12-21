import {z} from 'zod';
import {marginSummary,supplierSummary,type ActivityQuery} from './nest-mind-activity';
import {reviewCommerceQuote,MAX_MONEY_CENTS} from './nest-mind-commerce';
import {compareSupplierOffers} from './nest-mind-supplier';

const money=z.number().int().min(0).max(MAX_MONEY_CENTS);
const quote=z.strictObject({revenueCents:money.min(1),productCostCents:money,inboundFreightCents:money,outboundFulfillmentCents:money,feesCents:money,acquisitionCostCents:money,otherVariableCostCents:money,costsConfirmed:z.boolean()});
const offer=z.strictObject({supplier:z.string().trim().min(1).max(100),sourceReference:z.string().trim().min(1).max(200),quoteDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),verified:z.boolean(),quote});
export const analysisJobSchema=z.discriminatedUnion('workflow',[
 z.strictObject({workflow:z.literal('profitability'),quote}),
 z.strictObject({workflow:z.literal('supplier'),product:z.string().trim().min(1).max(200),quantity:z.number().int().min(1).max(10000),offers:z.array(offer).min(2).max(10)})
]);
export const analysisInputSchema=z.discriminatedUnion('action',[z.strictObject({action:z.literal('enqueue'),requestId:z.string().uuid().optional(),job:analysisJobSchema}),z.strictObject({action:z.literal('run')})]);
export function evaluateAnalysisJob(payload:unknown){
 const data=analysisJobSchema.parse(payload);
 if(data.workflow==='profitability')return marginSummary(reviewCommerceQuote(data.quote));
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Pacific/Honolulu',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 return supplierSummary(compareSupplierOffers(data.product,data.quantity,data.offers,today));
}
const gate="j.status='pending' AND c.paused=false";
// Only the explicitly unpaused owner is eligible. Selection is bounded; final commit rechecks the control and locks both rows.
export async function runAnalysisBatch(query:ActivityQuery,ownerId:string|null){
 const {rows}=await query(`SELECT j.owner_id,j.request_id,j.payload,j.workflow FROM nest_mind_pilot.execution_jobs j
 JOIN nest_mind_pilot.controls c ON c.owner_id=j.owner_id WHERE ${gate} AND ($1::text IS NULL OR j.owner_id=$1) ORDER BY j.created_at,j.request_id LIMIT 10`,[ownerId]);
 let completed=0,invalid=0;
 for(const row of rows){
  let summary:ReturnType<typeof evaluateAnalysisJob>;
  try{summary=evaluateAnalysisJob(row.payload);if(summary.workflow!==row.workflow)throw new Error('Workflow mismatch')}
  catch{
   const result=await query(`WITH locked AS (
    SELECT j.owner_id,j.request_id FROM nest_mind_pilot.execution_jobs j JOIN nest_mind_pilot.controls c ON c.owner_id=j.owner_id
    WHERE ${gate} AND j.owner_id=$1 AND j.request_id=$2 FOR UPDATE OF j,c SKIP LOCKED
   ) UPDATE nest_mind_pilot.execution_jobs j SET status='invalid',completed_at=now(),payload='{}'::jsonb FROM locked l
    WHERE j.owner_id=l.owner_id AND j.request_id=l.request_id RETURNING j.request_id`,[row.owner_id,row.request_id]);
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

/** Owner-visible queue metadata only, without quote payloads. */
export async function listAnalysisJobs(query:ActivityQuery,ownerId:string){
 if(!ownerId)throw new RangeError('Invalid owner');
 const result=await query("SELECT request_id,workflow,status,created_at,completed_at FROM nest_mind_pilot.execution_jobs WHERE owner_id=$1 ORDER BY created_at DESC,request_id DESC LIMIT 50",[ownerId]);
 return result.rows;
}

export async function enqueueAnalysisJob(query:ActivityQuery,ownerId:string,id:string,payload:unknown){
 if(!ownerId||!z.string().uuid().safeParse(id).success)throw new RangeError('Invalid owner or request');
 const parsed=analysisJobSchema.parse(payload);
 evaluateAnalysisJob(parsed);
 // The caller reuses a request UUID on retries. The owner/request primary key is the idempotency boundary.
 const queued=await query(`WITH enabled AS (SELECT owner_id FROM nest_mind_pilot.controls WHERE owner_id=$1 AND paused=false FOR UPDATE)
 INSERT INTO nest_mind_pilot.execution_jobs(owner_id,request_id,workflow,payload)
 SELECT owner_id,$2,$3,$4::jsonb FROM enabled WHERE (SELECT count(*) FROM nest_mind_pilot.execution_jobs WHERE owner_id=$1 AND status='pending')<100
 ON CONFLICT(owner_id,request_id) DO NOTHING RETURNING request_id,status`,[ownerId,id,parsed.workflow,JSON.stringify(parsed)]);
 if(queued.rows.length)return {requestId:id,status:'pending' as const,duplicate:false,canSpend:false as const,canSend:false as const};
 const existing=await query(`SELECT status,workflow FROM nest_mind_pilot.execution_jobs WHERE owner_id=$1 AND request_id=$2 AND (status<>'pending' OR payload=$3::jsonb)`,[ownerId,id,JSON.stringify(parsed)]);
 const row=existing.rows[0];
 if(!row||row.workflow!==parsed.workflow||!['pending','completed','invalid'].includes(String(row.status)))return null;
 return {requestId:id,status:String(row.status),duplicate:true,canSpend:false as const,canSend:false as const};
}
