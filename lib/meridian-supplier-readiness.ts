import {z} from 'zod';
import type {ActivityQuery} from './nest-mind-activity';
const candidateSchema=z.strictObject({
 supplier_id:z.string().regex(/^[a-z0-9_-]{1,80}$/),
 supplier_name:z.string().min(1).max(100),
 observed_at:z.string(),
 source_url:z.string().max(2000),
 account_status:z.enum(['pending','onboarding-available','approved','blocked','unknown']),
 direct_status:z.enum(['advertised','confirmed','not-supported','unknown']),
 offer_access:z.enum(['manual-quote','authorized-feed','unconfirmed','unavailable']),
 image_status:z.enum(['permission-offered','verified','unconfirmed']),
 evidence_summary:z.string().min(1).max(400),next_step:z.string().min(1).max(400),
 quote_count:z.number().int().nonnegative()
});
type Candidate=z.infer<typeof candidateSchema>;
const publicHosts:Record<string,readonly string[]>={
 'alliance-entertainment':['www.aent.com','aent.com','ir.aent.com'],
 'diecast-dropshipper':['www.diecastdropshipper.com','diecastdropshipper.com'],
 rsc:['www.bbb.org','bbb.org','rscards.com','www.rscards.com'],
 bcw:['www.bcwsupplies.com','bcwsupplies.com'],
 cinereplicas:['cinereplicas.com','www.cinereplicas.com']
};
export function safeRecordedSource(id:string,value:string):string|null{
 try{const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.port||!publicHosts[id]?.includes(url.hostname)||/\b(?:login|signin|sign-in|auth|token|account|checkout|reset|session)\b/i.test(decodeURIComponent(url.pathname)))return null;return url.toString()}catch{return null}
}
const account={pending:'Application / reply pending',approved:'Account approved','onboarding-available':'Onboarding available',blocked:'Account blocked',unknown:'Account unconfirmed'};
const direct={advertised:'Dropshipping advertised (not confirmed)',confirmed:'Direct program confirmed','not-supported':'No dropshipping',unknown:'Direct shipping unconfirmed'};
const offer={'manual-quote':'Manual quotes available','authorized-feed':'Authorized feed available',unconfirmed:'Offer access unconfirmed',unavailable:'Offers unavailable'};
const stock='Exact stock and delivered cost not established by this program record.';
export function summarizeSupplierCandidates(rows:unknown[],now:string){
 const t=Date.parse(now);if(!Number.isFinite(t))throw new RangeError('Invalid review time');
 const byId=new Map<string,Candidate>();
 for(const row of rows){const p=candidateSchema.parse(row);const ts=Date.parse(p.observed_at);if(!Number.isFinite(ts)||ts>t)continue;const old=byId.get(p.supplier_id);if(!old||ts>Date.parse(old.observed_at))byId.set(p.supplier_id,p);}
 const candidates=[...byId.values()].map(p=>{
  const ageDays=Math.floor((t-Date.parse(p.observed_at))/86400000);
  const stale=ageDays>30;
  const noDirect=p.direct_status==='not-supported'||p.account_status==='blocked';
  const rank=noDirect?6:stale?5:p.account_status==='approved'&&p.direct_status==='confirmed'?0:p.direct_status==='advertised'?(p.account_status==='pending'?1:2):3;
  const status=noDirect?'Not a direct-fulfillment option':stale?'Historical evidence; recheck':p.account_status==='approved'&&p.direct_status==='confirmed'?'Program confirmed, exact offer still needs verification':p.direct_status==='advertised'?'Promising lead; not approved':'Pending confirmation';
  const missing:string[]=[];
  if(!noDirect){if(stale)missing.push('Fresh written program terms');if(p.account_status!=='approved')missing.push('Account approval');if(p.direct_status!=='confirmed')missing.push('Direct shipping eligibility');if(p.offer_access==='unconfirmed'||p.offer_access==='unavailable')missing.push('Authorized offer or pricing access');missing.push('Exact product stock and delivered cost');if(p.image_status!=='verified')missing.push('Image-use permission');}
  return {id:p.supplier_id,name:p.supplier_name,rank,status,observedAt:p.observed_at,stale,account:account[p.account_status],direct:direct[p.direct_status],offer:offer[p.offer_access],evidence:p.evidence_summary,next:p.next_step,missing,stockCost:!p.quote_count?'No actual product quote recorded. Stock and delivered cost unknown.':stock,source:safeRecordedSource(p.supplier_id,p.source_url),quoteCount:p.quote_count,actionable:!noDirect};
 }).sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name));
 return {candidates,confirmedPrograms:candidates.filter(p=>p.rank===0).length,quoteCount:candidates.reduce((s,p)=>s+p.quoteCount,0),canPurchase:false as const,canSend:false as const,canPublish:false as const};
}
export type SupplierReadiness=ReturnType<typeof summarizeSupplierCandidates>;
export async function readMeridianSupplierReadiness(query:ActivityQuery,ownerId:string,now:string){
 if(!ownerId||ownerId.length>200)throw new RangeError('Owner binding required');
 const result=await query(`SELECT DISTINCT ON (p.supplier_id) p.supplier_id,p.supplier_name,p.observed_at,p.source_url,p.account_status,p.direct_status,p.offer_access,p.image_status,p.evidence_summary,p.next_step, (SELECT count(*)::int FROM nest_mind_pilot.supplier_direct_offer_reviews r WHERE r.owner_id=$1 AND r.supplier_id=p.supplier_id) AS quote_count FROM nest_mind_pilot.supplier_direct_program_evidence p WHERE p.owner_id=$1 ORDER BY p.supplier_id,p.observed_at DESC,p.recorded_at DESC`,[ownerId]);
 return summarizeSupplierCandidates(result.rows.map(r=>({...r,observed_at:r.observed_at instanceof Date?r.observed_at.toISOString():String(r.observed_at)})),now);
}
