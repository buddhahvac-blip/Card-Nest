import {isSyntheticAssistantQA,isSyntheticAssistantRef,ASSISTANT_QA_DB_HOST,ASSISTANT_QA_DB_ROLE,ASSISTANT_QA_DB_NAME} from './nest-mind-synthetic-assistant-policy';
import type {QuoteReview} from './nest-mind-commerce';
import type {SupplierComparison} from './nest-mind-supplier';
export type ActivitySummary={workflow:'profitability'|'supplier';outcome:string;offerCount:number;eligibleCount:number;marginBps:number|null};
export type ActivityResult=ActivitySummary & {requestId:string;completedAt:string};
export type AuditStatus='saved'|'disabled'|'unavailable'|'duplicate';
export type ActivityQuery=(sql:string,params:unknown[])=>Promise<{rows:Record<string,unknown>[]}>;
export function marginSummary(review:QuoteReview):ActivitySummary {
 return {workflow:'profitability',outcome:review.disposition,offerCount:1,eligibleCount:review.disposition==='owner-review'?1:0,marginBps:review.marginBps};
}
export function supplierSummary(result:SupplierComparison):ActivitySummary {
 return {workflow:'supplier',outcome:result.recommendedIndex===null?'no-eligible-offer':'eligible-offer',offerCount:result.offers.length,eligibleCount:result.offers.filter(o=>o.eligible).length,marginBps:result.recommendedIndex===null?null:result.offers[result.recommendedIndex].review.marginBps};
}
export async function writeCompletedRun(query:ActivityQuery,ownerId:string,requestId:string,summary:ActivitySummary):Promise<'saved'|'duplicate'> {
 // A single statement commits the completion event and its summary together; no raw supplier or customer text is accepted.
 const result=await query(`WITH inserted AS (
 INSERT INTO nest_mind_pilot.runs(owner_id,request_id,workflow,outcome,offer_count,eligible_count,margin_bps)
 VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(owner_id,request_id) DO NOTHING RETURNING owner_id,request_id
 ) INSERT INTO nest_mind_pilot.events(owner_id,request_id,event_type) SELECT owner_id,request_id,'completed' FROM inserted RETURNING request_id`,
 [ownerId,requestId,summary.workflow,summary.outcome,summary.offerCount,summary.eligibleCount,summary.marginBps]);
 return result.rows.length===1?'saved':'duplicate';
}
export async function listCompletedRuns(query:ActivityQuery,ownerId:string):Promise<ActivityResult[]> {
 const {rows}=await query(`SELECT request_id,workflow,outcome,offer_count,eligible_count,margin_bps,completed_at
 FROM nest_mind_pilot.runs WHERE owner_id=$1 ORDER BY completed_at DESC, request_id DESC LIMIT 50`,[ownerId]);
 return rows.map(row=>({requestId:String(row.request_id),workflow:row.workflow as ActivitySummary['workflow'],outcome:String(row.outcome),offerCount:Number(row.offer_count),eligibleCount:Number(row.eligible_count),marginBps:row.margin_bps===null?null:Number(row.margin_bps),completedAt:new Date(String(row.completed_at)).toISOString()}));
}
export function activityConnection(env:Record<string,string|undefined>):string|null{
 const synthetic=isSyntheticAssistantQA(env);
 if(isSyntheticAssistantRef(env)&&!synthetic)return null;
 // No default connection or production fallback; dedicated preview host must be explicitly pinned.
 if(env.VERCEL_ENV!=='preview'||env.NEST_MIND_ACTIVITY_ENABLED!=='true'||!env.NEST_MIND_ACTIVITY_DATABASE_URL||!env.NEST_MIND_ACTIVITY_EXPECTED_HOST)return null;
 try {
  const u=new URL(env.NEST_MIND_ACTIVITY_DATABASE_URL);
  // The isolated-only pilot must not require a live storefront database credential.
  const isolatedOnly=env.NEST_MIND_ISOLATED_ONLY==='true';
  if(isolatedOnly&&!synthetic&&(env.VERCEL_GIT_COMMIT_REF!=='nest-mind-commerce-pilot'||env.DATABASE_URL))return null;
  if(!env.DATABASE_URL&&!isolatedOnly)return null;
  const primary=env.DATABASE_URL?new URL(env.DATABASE_URL):null;
  const host=(value:string)=>value.toLowerCase().replace('-pooler.','.');
  if(!['postgres:','postgresql:'].includes(u.protocol)||!u.hostname.endsWith('.neon.tech')||u.hostname!==env.NEST_MIND_ACTIVITY_EXPECTED_HOST||(primary&&host(u.hostname)===host(primary.hostname)))return null;
  if(synthetic&&(u.hostname!==ASSISTANT_QA_DB_HOST||u.pathname!=='/'+ASSISTANT_QA_DB_NAME||u.username!==ASSISTANT_QA_DB_ROLE))return null;
  u.searchParams.set('sslmode','verify-full');
  return u.toString();
 }catch{return null}
}
