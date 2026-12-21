import type {ActivityQuery} from './nest-mind-activity';

/** Read-only evidence review against the isolated single-business pilot.
 * Imported references are not confirmation of inventory, achievable resale price,
 * current wholesale quotes, or completed sales. Never authorizes business actions.
 */
export const MARKET_MAX_AGE_MS=24*60*60*1000;
const MAX_ROWS=100;
const cents=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=100_000_000;
const safeText=(v:unknown,max:number)=>typeof v==='string'&&v.trim()&&v.length<=max?v:null;
const date=(v:unknown)=>typeof v==='string'||v instanceof Date?new Date(v).getTime():NaN;
export type MarketReference={
 sku:string;product:string;catalogCents:number;indexCents:number;differenceCents:number;
 sourceName:string;sourceUrl:string;observedAt:string;availability:string;shippingCents:number|null;
 status:'reference-only'|'stale'|'future';
};
function sourceUrl(v:unknown):string|null{
 // This pilot's only provisioned market index is the exact-item CCG Index feed.
 if(typeof v!=='string')return null;
 try{const u=new URL(v);return u.protocol==='https:'&&u.host==='ccgindex.com'&&!u.username&&!u.password&&!u.search&&!u.hash&&/^\/item\/\d+$/.test(u.pathname)?u.href:null}catch{return null}
}
export function reviewMarketReference(row:Record<string,unknown>,nowMs:number):MarketReference|null{
 const sku=safeText(row.sku,100),product=safeText(row.product_name,200),sourceName=safeText(row.source_name,160),url=sourceUrl(row.source_url);
 const observed=date(row.observed_at),catalog=row.catalog_price_cents,index=row.price_cents;
 if(!Number.isFinite(nowMs)||!sku||!product||!sourceName||!url||row.observation_type!=='market_index'||row.region!=='US national'||!cents(catalog)||!cents(index)||index===0||!Number.isFinite(observed))return null;
 const age=nowMs-observed;
 return {sku,product,catalogCents:catalog,indexCents:index,differenceCents:catalog-index,sourceName,sourceUrl:url,observedAt:new Date(observed).toISOString(),availability:row.availability_status==='unverified'?'Unverified':'Not independently confirmed',shippingCents:cents(row.shipping_cents)?row.shipping_cents:null,status:age<0?'future':age>MARKET_MAX_AGE_MS?'stale':'reference-only'};
}
const count=(v:unknown)=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)throw new Error('Invalid evidence count');return v};
const array=(v:unknown)=>{if(!Array.isArray(v)||v.length>MAX_ROWS||v.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw new Error('Invalid evidence rows');return v as Record<string,unknown>[]};
export const EVIDENCE_REVIEW_SQL=`WITH latest AS (
 SELECT c.sku,c.product_name,c.catalog_price_cents,c.availability_status,m.source_name,m.source_url,m.region,m.observation_type,m.price_cents,m.shipping_cents,m.observed_at
 FROM nest_mind_pilot.catalog_reference c JOIN LATERAL (
   SELECT source_name,source_url,region,observation_type,price_cents,shipping_cents,observed_at FROM nest_mind_pilot.market_observations
   WHERE sku=c.sku ORDER BY observed_at DESC,id DESC LIMIT 1
 ) m ON true ORDER BY c.sku LIMIT 100
), supplier_groups AS (
 SELECT status,offer_kind,count(*)::int AS count FROM nest_mind_pilot.supplier_opportunities GROUP BY status,offer_kind ORDER BY status,offer_kind LIMIT 100
), feeds AS (
 SELECT feed_key,status,source_as_of FROM nest_mind_pilot.feed_status ORDER BY feed_key LIMIT 100
)
SELECT (SELECT count(*)::int FROM nest_mind_pilot.catalog_reference) AS catalog_count,
 (SELECT count(*)::int FROM nest_mind_pilot.market_observations) AS observation_count,
 (SELECT count(*)::int FROM nest_mind_pilot.supplier_opportunities) AS supplier_count,
 (SELECT COALESCE(sum(proposed_units),0)::int FROM nest_mind_pilot.planned_allocations WHERE custody_status='unconfirmed') AS unconfirmed_units,
 COALESCE((SELECT jsonb_agg(to_jsonb(latest) ORDER BY sku) FROM latest),'[]'::jsonb) AS market,
 COALESCE((SELECT jsonb_agg(to_jsonb(supplier_groups) ORDER BY status,offer_kind) FROM supplier_groups),'[]'::jsonb) AS suppliers,
 COALESCE((SELECT jsonb_agg(to_jsonb(feeds) ORDER BY feed_key) FROM feeds),'[]'::jsonb) AS feeds`;
export async function runEvidenceReview(query:ActivityQuery,nowIso:string){
 const now=date(nowIso);
 if(!Number.isFinite(now))throw new RangeError('Invalid review date');
 const {rows}=await query(EVIDENCE_REVIEW_SQL,[]);
 if(rows.length!==1)throw new Error('Evidence snapshot unavailable');
 const row=rows[0],marketRows=array(row.market),supplierRows=array(row.suppliers),feedRows=array(row.feeds);
 const market=marketRows.map(r=>reviewMarketReference(r,now)).filter((r):r is MarketReference=>r!==null);
 const fresh=market.filter(r=>r.status==='reference-only');
 const suppliers=supplierRows.map(r=>({status:safeText(r.status,80)??'unknown',kind:safeText(r.offer_kind,80)??'unknown',count:count(r.count)}));
 const feeds=feedRows.map(r=>{
  const observed=date(r.source_as_of);
  return {key:safeText(r.feed_key,80)??'unknown',status:safeText(r.status,80)??'unknown',sourceAsOf:Number.isFinite(observed)?new Date(observed).toISOString():null,fresh:r.status==='observed'&&Number.isFinite(observed)&&observed<=now&&now-observed<=MARKET_MAX_AGE_MS};
 });
 const catalogCount=count(row.catalog_count),supplierCount=count(row.supplier_count);
 return {
  status:'read-only-review' as const,reviewedAt:new Date(now).toISOString(),
  catalogCount,observationCount:count(row.observation_count),supplierCount,unconfirmedUnits:count(row.unconfirmed_units),
  freshMarketSkuCount:fresh.length,rejectedMarketRows:marketRows.length-market.length,market,suppliers,feeds,
  // Independent observations are not business authority. No cost/stock/identity or purchase qualification here.
  pricingReady:false as const,procurementReady:false as const,inventoryReady:false as const,salesReady:false as const,
  canSpend:false as const,canSend:false as const,canExecute:false as const
 };
}
export type EvidenceReview=Awaited<ReturnType<typeof runEvidenceReview>>;
